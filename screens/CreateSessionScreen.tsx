import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import AppButton from "@/components/AppButton";
import Chip from "@/components/Chip";
import ErrorBanner from "@/components/ErrorBanner";
import FormField from "@/components/FormField";
import ScreenHeader from "@/components/ScreenHeader";
import { COLORS } from "@/constants/COLOR";
import { useCommunity, useUid } from "@/hooks/use-data";
import { ScreenProps } from "@/navigation/types";
import { createSession } from "@/services/sessions";
import { showAlert } from "@/utils/dialog";
import { friendlyDatabaseError, parseDateTime, toDateInput } from "@/utils/format";
import { notifySuccess } from "@/utils/haptics";

const addDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return toDateInput(d);
};

export default function CreateSessionScreen({ route, navigation }: ScreenProps<"CreateSession">) {
  const { communityId, communityName } = route.params;
  const uid = useUid();
  const { community } = useCommunity(communityId);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(addDays(1));
  const [time, setTime] = useState("14:00");
  const [location, setLocation] = useState("");
  const [meetingLink, setMeetingLink] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const quickDates = [
    { label: "Today", value: addDays(0) },
    { label: "Tomorrow", value: addDays(1) },
    { label: "In 1 week", value: addDays(7) },
  ];

  const handleCreate = async () => {
    setError(null);
    if (!title.trim()) {
      setError("Give the session a title.");
      return;
    }
    const startsAt = parseDateTime(date, time);
    if (!startsAt) {
      setError("Use the format YYYY-MM-DD for the date and HH:MM for the time.");
      return;
    }
    if (startsAt < Date.now()) {
      setError("Please choose a future date and time.");
      return;
    }
    if (!location.trim() && !meetingLink.trim()) {
      setError("Add a location or a meeting link.");
      return;
    }
    const link = meetingLink.trim();
    if (link && !/^https?:\/\//i.test(link)) {
      setError("The meeting link must start with http:// or https://");
      return;
    }

    setLoading(true);
    try {
      await createSession(
        communityId,
        uid,
        {
          title: title.trim(),
          description: description.trim(),
          startsAt,
          location: location.trim(),
          meetingLink: link,
        },
        {
          communityName: community?.name || communityName,
          memberIds: Object.keys(community?.members ?? {}),
        }
      );
      notifySuccess();
      navigation.goBack();
    } catch (e) {
      console.log("CREATE SESSION ERROR", e);
      const msg = friendlyDatabaseError(
        e,
        "Could not schedule the session. Only organizers can schedule sessions."
      );
      setError(msg);
      showAlert("Error", msg);
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScreenHeader title="Schedule a session" subtitle={communityName} onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <ErrorBanner message={error} />

          <FormField
            label="Title *"
            icon="create-outline"
            placeholder="e.g. Exam revision – Chapter 3"
            value={title}
            onChangeText={(t) => {
              setError(null);
              setTitle(t);
            }}
            maxLength={80}
          />
          <FormField
            label="Description"
            icon="document-text-outline"
            placeholder="What will you cover? What should members bring?"
            multiline
            value={description}
            onChangeText={setDescription}
            maxLength={500}
          />

          <Text style={styles.label}>When *</Text>
          <View style={styles.chips}>
            {quickDates.map((q) => (
              <Chip key={q.label} label={q.label} selected={date === q.value} onPress={() => setDate(q.value)} />
            ))}
          </View>
          <View style={styles.row}>
            <View style={{ flex: 1.4 }}>
              <FormField
                icon="calendar-outline"
                placeholder="YYYY-MM-DD"
                value={date}
                onChangeText={setDate}
                keyboardType="numbers-and-punctuation"
                maxLength={10}
              />
            </View>
            <View style={{ flex: 1 }}>
              <FormField
                icon="time-outline"
                placeholder="HH:MM"
                value={time}
                onChangeText={setTime}
                keyboardType="numbers-and-punctuation"
                maxLength={5}
              />
            </View>
          </View>

          <Text style={styles.label}>Where * (location and/or link)</Text>
          <FormField
            icon="location-outline"
            placeholder="e.g. Library, room B12"
            value={location}
            onChangeText={setLocation}
            maxLength={120}
          />
          <FormField
            icon="videocam-outline"
            placeholder="https://meet.google.com/..."
            autoCapitalize="none"
            keyboardType="url"
            value={meetingLink}
            onChangeText={setMeetingLink}
          />

          <AppButton title="Publish session" icon="checkmark" onPress={handleCreate} loading={loading} style={{ marginTop: 8 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 20, paddingBottom: 48 },
  label: { fontSize: 14, fontWeight: "600", color: COLORS.text, marginBottom: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap" },
  row: { flexDirection: "row", gap: 10 },
});
