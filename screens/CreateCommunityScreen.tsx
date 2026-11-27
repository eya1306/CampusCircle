import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import AppButton from "@/components/AppButton";
import Chip from "@/components/Chip";
import ErrorBanner from "@/components/ErrorBanner";
import FormField from "@/components/FormField";
import ScreenHeader from "@/components/ScreenHeader";
import { CATEGORIES } from "@/constants/categories";
import { COLORS } from "@/constants/COLOR";
import { useUid } from "@/hooks/use-data";
import { ScreenProps } from "@/navigation/types";
import { createCommunity } from "@/services/communities";
import { CommunityCategory } from "@/types/models";
import { showAlert } from "@/utils/dialog";
import { friendlyDatabaseError } from "@/utils/format";

export default function CreateCommunityScreen({ navigation }: ScreenProps<"CreateCommunity">) {
  const uid = useUid();
  const [name, setName] = useState("");
  const [category, setCategory] = useState<CommunityCategory>("study_group");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    setError(null);
    if (!uid) {
      setError("You must be signed in to create a community.");
      return;
    }
    if (name.trim().length < 3) {
      setError("Please give your community a name (at least 3 characters).");
      return;
    }
    if (!description.trim()) {
      setError("Tell students what this community is about.");
      return;
    }
    setLoading(true);
    try {
      const id = await createCommunity(uid, {
        name: name.trim(),
        category,
        subject: subject.trim(),
        description: description.trim(),
        isPublic,
      });
      navigation.replace("CommunityDetails", { communityId: id });
    } catch (e) {
      console.log("CREATE COMMUNITY ERROR", e);
      const msg = friendlyDatabaseError(e, "Could not create the community. Please try again.");
      setError(msg);
      showAlert("Error", msg);
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="New community"
        subtitle="Create a club, course space or study group"
        onBack={() => navigation.goBack()}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <ErrorBanner message={error} />

          <Text style={styles.label}>Type</Text>
          <View style={styles.chips}>
            {CATEGORIES.map((c) => (
              <Chip
                key={c.key}
                label={c.label}
                icon={c.icon}
                color={c.color}
                selected={category === c.key}
                onPress={() => setCategory(c.key)}
              />
            ))}
          </View>

          <FormField
            label="Name *"
            icon="people-outline"
            placeholder="e.g. Robotics Club, Algorithms Study Group"
            value={name}
            onChangeText={(t) => {
              setError(null);
              setName(t);
            }}
            maxLength={60}
          />
          <FormField
            label={category === "course" ? "Course code / subject" : "Subject"}
            icon="pricetag-outline"
            placeholder={category === "club" ? "e.g. Technology, Music, Sports" : "e.g. Databases, Calculus II"}
            value={subject}
            onChangeText={setSubject}
            maxLength={60}
          />
          <FormField
            label="Description *"
            icon="document-text-outline"
            placeholder="What will members do here? Who should join?"
            multiline
            value={description}
            onChangeText={(t) => {
              setError(null);
              setDescription(t);
            }}
            maxLength={500}
          />

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchTitle}>{isPublic ? "Public" : "Private"}</Text>
              <Text style={styles.switchHint}>
                {isPublic
                  ? "Anyone can find this community in Discover and join it."
                  : "Hidden from Discover. Only organizers can add members."}
              </Text>
            </View>
            <Switch
              value={isPublic}
              onValueChange={setIsPublic}
              trackColor={{ true: COLORS.primary, false: COLORS.border }}
              thumbColor={COLORS.white}
            />
          </View>

          <AppButton title="Create community" icon="checkmark" onPress={handleCreate} loading={loading} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 20, paddingBottom: 48 },
  label: { fontSize: 14, fontWeight: "600", color: COLORS.text, marginBottom: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", marginBottom: 8 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 20,
  },
  switchTitle: { fontSize: 15, fontWeight: "700", color: COLORS.text },
  switchHint: { fontSize: 13, color: COLORS.textMuted, marginTop: 2, marginRight: 10 },
});
