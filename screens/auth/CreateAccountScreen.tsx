import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppButton from "@/components/AppButton";
import ErrorBanner from "@/components/ErrorBanner";
import FormField from "@/components/FormField";
import ScreenHeader from "@/components/ScreenHeader";
import { COLORS } from "@/constants/COLOR";
import { useAuth } from "@/context/AuthContext";
import { auth } from "@/firebaseConfig";
import { ScreenProps } from "@/navigation/types";
import { createUserProfile } from "@/services/users";
import { showAlert } from "@/utils/dialog";
import { friendlyAuthError, friendlyDatabaseError, parseList } from "@/utils/format";

export default function CreateAccountScreen({ navigation }: ScreenProps<"CreateAccount">) {
  const { setSigningUp } = useAuth();
  const [form, setForm] = useState({
    name: "",
    email: "",
    university: "",
    major: "",
    year: "",
    courses: "",
    interests: "",
    password: "",
    confirm: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setField = (key: keyof typeof form) => (value: string) => {
    setError(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSignup = async () => {
    setError(null);
    if (!form.name.trim() || !form.email.trim() || !form.university.trim() || !form.password) {
      setError("Name, email, university and password are required.");
      return;
    }
    if (form.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (form.password !== form.confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    setSigningUp(true);
    try {
      const { user } = await createUserWithEmailAndPassword(auth, form.email.trim(), form.password);
      await updateProfile(user, { displayName: form.name.trim() });
      try {
        await createUserProfile(user.uid, {
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          university: form.university.trim(),
          major: form.major.trim(),
          year: form.year.trim(),
          courses: parseList(form.courses),
          interests: parseList(form.interests),
          bio: "",
          availability: "",
          profileImage: "",
        });
      } catch (dbErr) {
        const msg = friendlyDatabaseError(dbErr, "Account created, but saving your profile failed.");
        showAlert("Database permission issue", msg);
      }
      // Allow RootNavigator to enter the signed-in stack now that profile write finished.
      setSigningUp(false);
    } catch (err) {
      setSigningUp(false);
      const msg = friendlyAuthError(err);
      setError(msg);
      showAlert("Sign up failed", msg);
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Create your account"
        subtitle="Join your campus community"
        onBack={() => navigation.goBack()}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <ErrorBanner message={error} />

          <Text style={styles.section}>About you</Text>
          <FormField label="Full name *" icon="person-outline" placeholder="Eya Thebty" value={form.name} onChangeText={setField("name")} />
          <FormField
            label="University email *"
            icon="mail-outline"
            placeholder="you@university.edu"
            keyboardType="email-address"
            autoCapitalize="none"
            value={form.email}
            onChangeText={setField("email")}
          />
          <FormField label="University *" icon="business-outline" placeholder="e.g. University of Tunis" value={form.university} onChangeText={setField("university")} />
          <FormField label="Field of study" icon="school-outline" placeholder="e.g. Computer Science" value={form.major} onChangeText={setField("major")} />
          <FormField label="Year" icon="calendar-outline" placeholder="e.g. 2nd year" value={form.year} onChangeText={setField("year")} />

          <Text style={styles.section}>Courses & interests</Text>
          <FormField
            label="Courses"
            icon="book-outline"
            placeholder="Mobile Dev, Databases, Algorithms"
            hint="Separate with commas — used to suggest classmates."
            value={form.courses}
            onChangeText={setField("courses")}
          />
          <FormField
            label="Interests"
            icon="heart-outline"
            placeholder="Robotics, Photography, AI"
            hint="Separate with commas."
            value={form.interests}
            onChangeText={setField("interests")}
          />

          <Text style={styles.section}>Security</Text>
          <FormField label="Password *" icon="lock-closed-outline" placeholder="At least 6 characters" password autoCapitalize="none" value={form.password} onChangeText={setField("password")} />
          <FormField label="Confirm password *" icon="lock-closed-outline" placeholder="Repeat your password" password autoCapitalize="none" value={form.confirm} onChangeText={setField("confirm")} />

          <AppButton title="Create account" onPress={handleSignup} loading={loading} style={{ marginTop: 8 }} />
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.switch}>
            <Text style={styles.switchText}>
              Already have an account? <Text style={styles.switchBold}>Sign in</Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 20, paddingBottom: 48 },
  section: { fontSize: 13, fontWeight: "800", color: COLORS.primary, textTransform: "uppercase", marginBottom: 10, marginTop: 6 },
  switch: { marginTop: 18, alignItems: "center" },
  switchText: { color: COLORS.textMuted, fontSize: 14 },
  switchBold: { color: COLORS.primary, fontWeight: "700" },
});
