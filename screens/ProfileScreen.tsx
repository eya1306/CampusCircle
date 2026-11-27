import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import {
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  signOut,
  updateProfile,
} from "firebase/auth";
import { ref, update } from "firebase/database";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppButton from "@/components/AppButton";
import Avatar from "@/components/Avatar";
import Chip from "@/components/Chip";
import ErrorBanner from "@/components/ErrorBanner";
import FormField from "@/components/FormField";
import ScreenHeader from "@/components/ScreenHeader";
import { COLORS, SHADOW } from "@/constants/COLOR";
import { useAuth } from "@/context/AuthContext";
import { auth, db } from "@/firebaseConfig";
import { useCommunities, useUserProfile } from "@/hooks/use-data";
import { TabProps } from "@/navigation/types";
import { isMember, isOrganizer, memberCount } from "@/services/communities";
import { goOffline, updateUserProfile } from "@/services/users";
import { UserProfile } from "@/types/models";
import { showAlert } from "@/utils/dialog";
import { friendlyDatabaseError, parseList } from "@/utils/format";

// Profile pictures are stored as small base64 data URIs in the database so
// that every student can see them (no extra storage service needed).
const MAX_IMAGE_SIZE = 700_000;

export default function ProfileScreen({ navigation }: TabProps<"Profile">) {
  const { user, uid } = useAuth();
  const { profile, loading, error: loadError } = useUserProfile(uid);
  const { communities } = useCommunities();

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    university: "",
    major: "",
    year: "",
    bio: "",
    courses: "",
    interests: "",
    availability: "",
  });
  const [deleteVisible, setDeleteVisible] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleting, setDeleting] = useState(false);

  // Never trap a signed-in user on an infinite spinner if their DB profile
  // hasn't been created yet or if RTDB returned permission denied.
  const displayProfile: UserProfile = profile ?? {
    id: uid,
    name: user?.displayName || user?.email?.split("@")[0] || "Student",
    email: user?.email || "",
    university: "",
    major: "",
    year: "",
    bio: "",
    courses: [],
    interests: [],
    availability: "",
    profileImage: "",
  };

  const setField = (key: keyof typeof form) => (value: string) => {
    setActionError(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const startEditing = () => {
    setActionError(null);
    setForm({
      name: displayProfile.name,
      university: displayProfile.university ?? "",
      major: displayProfile.major ?? "",
      year: displayProfile.year ?? "",
      bio: displayProfile.bio ?? "",
      courses: (displayProfile.courses ?? []).join(", "),
      interests: (displayProfile.interests ?? []).join(", "),
      availability: displayProfile.availability ?? "",
    });
    setEditing(true);
  };

  const saveProfile = async () => {
    setActionError(null);
    if (!form.name.trim()) {
      setActionError("Please enter your name.");
      return;
    }
    setSaving(true);
    try {
      await updateUserProfile(uid, {
        name: form.name.trim(),
        email: displayProfile.email,
        university: form.university.trim(),
        major: form.major.trim(),
        year: form.year.trim(),
        bio: form.bio.trim(),
        availability: form.availability.trim(),
        courses: parseList(form.courses),
        interests: parseList(form.interests),
      });
      if (auth.currentUser) await updateProfile(auth.currentUser, { displayName: form.name.trim() });
      setEditing(false);
    } catch (e) {
      console.log(e);
      const msg = friendlyDatabaseError(e, "Failed to update your profile.");
      setActionError(msg);
      showAlert("Error", msg);
    } finally {
      setSaving(false);
    }
  };

  const pickImage = async () => {
    setActionError(null);
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      showAlert("Permission required", "Allow access to your photos to set a profile picture.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.2,
      base64: true,
    });
    if (result.canceled || !result.assets[0]?.base64) return;

    const asset = result.assets[0];
    const dataUri = `data:${asset.mimeType ?? "image/jpeg"};base64,${asset.base64}`;
    if (dataUri.length > MAX_IMAGE_SIZE) {
      showAlert("Image too large", "Please choose a smaller picture or crop it more.");
      return;
    }
    setUploading(true);
    try {
      await updateUserProfile(uid, { profileImage: dataUri });
    } catch (e) {
      console.log(e);
      const msg = friendlyDatabaseError(e, "Failed to update your profile picture.");
      setActionError(msg);
      showAlert("Error", msg);
    } finally {
      setUploading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await goOffline(uid);
      await signOut(auth); // RootNavigator shows the login screen
    } catch {
      showAlert("Error", "Failed to sign out. Please try again.");
    }
  };

  const confirmDeleteAccount = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser?.email) return;
    if (!deletePassword) {
      showAlert("Password required", "Enter your password to confirm.");
      return;
    }
    setDeleting(true);
    try {
      await reauthenticateWithCredential(
        currentUser,
        EmailAuthProvider.credential(currentUser.email, deletePassword)
      );

      // Leave every community; delete the ones where you are the only member.
      const updates: Record<string, null> = {};
      communities
        .filter((c) => isMember(c, uid))
        .forEach((c) => {
          if (isOrganizer(c, uid) && memberCount(c) === 1) {
            updates[`communities/${c.id}`] = null;
            updates[`messages/${c.id}`] = null;
            updates[`sessions/${c.id}`] = null;
            updates[`lastMessages/${c.id}`] = null;
          } else {
            updates[`communities/${c.id}/members/${uid}`] = null;
          }
        });
      updates[`userChats/${uid}`] = null;
      updates[`unread/${uid}`] = null;
      updates[`notifications/${uid}`] = null;
      updates[`users/${uid}`] = null;

      await goOffline(uid);
      await update(ref(db), updates).catch(() => {});
      await deleteUser(currentUser);
    } catch (e: any) {
      console.log(e);
      showAlert(
        "Error",
        e?.code === "auth/invalid-credential" || e?.code === "auth/wrong-password"
          ? "Incorrect password."
          : "Failed to delete your account."
      );
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={COLORS.primary} />
      </View>
    );
  }

  const joinedCount = communities.filter((c) => isMember(c, uid)).length;

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="My profile"
        subtitle={displayProfile.email}
        right={
          !editing ? (
            <TouchableOpacity onPress={startEditing} hitSlop={10}>
              <Ionicons name="create-outline" size={24} color={COLORS.white} />
            </TouchableOpacity>
          ) : null
        }
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <ErrorBanner message={loadError || actionError} />

          <View style={styles.hero}>
            <TouchableOpacity onPress={pickImage} disabled={uploading}>
              <Avatar name={displayProfile.name} uri={displayProfile.profileImage} size={104} />
              <View style={styles.cameraBadge}>
                {uploading ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Ionicons name="camera" size={16} color={COLORS.white} />
                )}
              </View>
            </TouchableOpacity>
            <Text style={styles.name}>{displayProfile.name}</Text>
            <Text style={styles.info}>
              {[displayProfile.major, displayProfile.year, displayProfile.university]
                .filter(Boolean)
                .join(" · ") || "Complete your profile so classmates can find you"}
            </Text>
            <Text style={styles.count}>
              {joinedCount} communit{joinedCount === 1 ? "y" : "ies"}
            </Text>
          </View>

          {editing ? (
            <View style={styles.card}>
              <FormField label="Full name" icon="person-outline" value={form.name} onChangeText={setField("name")} />
              <FormField label="University" icon="business-outline" value={form.university} onChangeText={setField("university")} />
              <FormField label="Field of study" icon="school-outline" value={form.major} onChangeText={setField("major")} />
              <FormField label="Year" icon="calendar-outline" value={form.year} onChangeText={setField("year")} />
              <FormField
                label="Bio"
                icon="chatbox-ellipses-outline"
                multiline
                placeholder="A few words about you"
                value={form.bio}
                onChangeText={setField("bio")}
                maxLength={300}
              />
              <FormField
                label="Courses"
                icon="book-outline"
                hint="Separate with commas"
                value={form.courses}
                onChangeText={setField("courses")}
              />
              <FormField
                label="Interests"
                icon="heart-outline"
                hint="Separate with commas"
                value={form.interests}
                onChangeText={setField("interests")}
              />
              <FormField
                label="Availability"
                icon="time-outline"
                placeholder="e.g. Weekday evenings, Saturday mornings"
                value={form.availability}
                onChangeText={setField("availability")}
              />
              <View style={styles.row}>
                <AppButton title="Cancel" variant="outline" onPress={() => setEditing(false)} style={{ flex: 1 }} />
                <AppButton title="Save" onPress={saveProfile} loading={saving} style={{ flex: 1 }} />
              </View>
            </View>
          ) : (
            <>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>About</Text>
                <Text style={displayProfile.bio ? styles.body : styles.muted}>
                  {displayProfile.bio || "No bio yet."}
                </Text>
              </View>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Courses</Text>
                {displayProfile.courses?.length ? (
                  <View style={styles.chips}>
                    {displayProfile.courses.map((c) => (
                      <Chip key={c} label={c} icon="book-outline" />
                    ))}
                  </View>
                ) : (
                  <Text style={styles.muted}>Add your courses to find classmates.</Text>
                )}
              </View>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Interests</Text>
                {displayProfile.interests?.length ? (
                  <View style={styles.chips}>
                    {displayProfile.interests.map((i) => (
                      <Chip key={i} label={i} color={COLORS.accent} />
                    ))}
                  </View>
                ) : (
                  <Text style={styles.muted}>No interests added.</Text>
                )}
              </View>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Availability</Text>
                <Text style={displayProfile.availability ? styles.body : styles.muted}>
                  {displayProfile.availability || "Not specified."}
                </Text>
              </View>

              <AppButton
                title="View my public profile"
                icon="eye-outline"
                variant="ghost"
                onPress={() => navigation.navigate("StudentProfile", { userId: uid })}
                style={{ marginTop: 16 }}
              />
              <AppButton title="Sign out" icon="log-out-outline" variant="outline" onPress={handleLogout} style={{ marginTop: 10 }} />
              <AppButton
                title="Delete account"
                icon="trash-outline"
                variant="danger"
                onPress={() => setDeleteVisible(true)}
                style={{ marginTop: 10 }}
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={deleteVisible} animationType="fade" transparent onRequestClose={() => setDeleteVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Delete account</Text>
            <Text style={styles.warning}>
              This permanently deletes your profile and removes you from all communities. Enter your password to
              confirm.
            </Text>
            <FormField
              icon="lock-closed-outline"
              placeholder="Password"
              password
              autoCapitalize="none"
              value={deletePassword}
              onChangeText={setDeletePassword}
            />
            <View style={styles.row}>
              <AppButton
                title="Cancel"
                variant="outline"
                style={{ flex: 1 }}
                onPress={() => {
                  setDeleteVisible(false);
                  setDeletePassword("");
                }}
              />
              <AppButton
                title="Delete"
                style={{ flex: 1, backgroundColor: COLORS.danger, borderColor: COLORS.danger }}
                loading={deleting}
                onPress={confirmDeleteAccount}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: COLORS.background },
  scroll: { padding: 16, paddingBottom: 40 },
  hero: { alignItems: "center", backgroundColor: COLORS.card, borderRadius: 18, padding: 20, ...SHADOW },
  cameraBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: COLORS.white,
  },
  name: { fontSize: 22, fontWeight: "800", color: COLORS.text, marginTop: 12 },
  info: { fontSize: 14, color: COLORS.textMuted, marginTop: 4, textAlign: "center" },
  count: { fontSize: 13, color: COLORS.primary, fontWeight: "700", marginTop: 8 },
  card: { backgroundColor: COLORS.card, borderRadius: 18, padding: 16, marginTop: 12, ...SHADOW },
  cardTitle: { fontSize: 15, fontWeight: "800", color: COLORS.text, marginBottom: 10 },
  body: { fontSize: 15, color: COLORS.text, lineHeight: 22 },
  muted: { fontSize: 14, color: COLORS.textMuted },
  chips: { flexDirection: "row", flexWrap: "wrap" },
  row: { flexDirection: "row", gap: 10 },
  modalOverlay: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "rgba(0,0,0,0.4)" },
  modal: { width: "88%", backgroundColor: COLORS.background, borderRadius: 20, padding: 20 },
  modalTitle: { fontSize: 20, fontWeight: "800", color: COLORS.text, marginBottom: 8 },
  warning: { fontSize: 14, color: COLORS.danger, marginBottom: 14, lineHeight: 20 },
});
