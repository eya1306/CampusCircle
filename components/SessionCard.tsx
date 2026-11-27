import { Ionicons } from "@expo/vector-icons";
import { Linking, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { RSVP_OPTIONS } from "@/constants/categories";
import { COLORS, SHADOW } from "@/constants/COLOR";
import { isUpcoming, rsvpCounts } from "@/services/sessions";
import { RsvpStatus, StudySession } from "@/types/models";
import { showAlert } from "@/utils/dialog";
import { formatSessionDate } from "@/utils/format";

type Props = {
  session: StudySession;
  uid: string;
  /** Shown above the title (e.g. on the home screen). */
  communityName?: string;
  /** Members can RSVP. */
  canRsvp?: boolean;
  /** Organizers can delete. */
  canManage?: boolean;
  onRsvp?: (status: RsvpStatus | null) => void;
  onDelete?: () => void;
  onPress?: () => void;
  compact?: boolean;
};

export default function SessionCard({
  session,
  uid,
  communityName,
  canRsvp,
  canManage,
  onRsvp,
  onDelete,
  onPress,
  compact,
}: Props) {
  const counts = rsvpCounts(session);
  const myStatus = session.rsvps?.[uid];
  const past = !isUpcoming(session);

  const openLink = () => {
    if (!session.meetingLink) return;
    Linking.openURL(session.meetingLink).catch(() =>
      showAlert("Error", "Unable to open the meeting link.")
    );
  };

  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.85 : 1}
      onPress={onPress}
      disabled={!onPress}
      style={[styles.card, past && { opacity: 0.6 }]}
    >
      <View style={styles.header}>
        <View style={styles.dateBox}>
          <Ionicons name="calendar" size={20} color={COLORS.primary} />
        </View>
        <View style={{ flex: 1 }}>
          {communityName ? (
            <Text style={styles.community} numberOfLines={1}>
              {communityName}
            </Text>
          ) : null}
          <Text style={styles.title} numberOfLines={2}>
            {session.title}
          </Text>
          <Text style={styles.date}>
            {formatSessionDate(session.startsAt)}
            {past ? " · Ended" : ""}
          </Text>
        </View>
        {canManage && onDelete && (
          <TouchableOpacity onPress={onDelete} hitSlop={10}>
            <Ionicons name="trash-outline" size={20} color={COLORS.danger} />
          </TouchableOpacity>
        )}
      </View>

      {!compact && session.description ? (
        <Text style={styles.description}>{session.description}</Text>
      ) : null}

      {session.location ? (
        <View style={styles.infoRow}>
          <Ionicons name="location-outline" size={16} color={COLORS.textMuted} />
          <Text style={styles.infoText}>{session.location}</Text>
        </View>
      ) : null}
      {session.meetingLink ? (
        <TouchableOpacity style={styles.infoRow} onPress={openLink}>
          <Ionicons name="videocam-outline" size={16} color={COLORS.primary} />
          <Text style={[styles.infoText, styles.link]} numberOfLines={1}>
            {session.meetingLink}
          </Text>
        </TouchableOpacity>
      ) : null}

      <Text style={styles.counts}>
        {counts.going} going · {counts.maybe} maybe · {counts.not_going} can&apos;t go
      </Text>

      {!compact && canRsvp && !past && (
        <View style={styles.rsvpRow}>
          {RSVP_OPTIONS.map((opt) => {
            const selected = myStatus === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                style={[styles.rsvpButton, selected && styles.rsvpSelected]}
                onPress={() => onRsvp?.(selected ? null : opt.key)}
              >
                <Ionicons name={opt.icon} size={16} color={selected ? COLORS.white : COLORS.primary} />
                <Text style={[styles.rsvpText, selected && { color: COLORS.white }]}>{opt.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
      {compact && myStatus && (
        <Text style={styles.myStatus}>
          Your answer: {RSVP_OPTIONS.find((o) => o.key === myStatus)?.label}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    ...SHADOW,
  },
  header: { flexDirection: "row", alignItems: "flex-start" },
  dateBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.primaryLight,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  community: { fontSize: 12, fontWeight: "700", color: COLORS.primary, marginBottom: 2 },
  title: { fontSize: 16, fontWeight: "700", color: COLORS.text },
  date: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  description: { fontSize: 14, color: COLORS.text, marginTop: 10, lineHeight: 20 },
  infoRow: { flexDirection: "row", alignItems: "center", marginTop: 8 },
  infoText: { fontSize: 14, color: COLORS.text, marginLeft: 6, flex: 1 },
  link: { color: COLORS.primary, textDecorationLine: "underline" },
  counts: { fontSize: 12, color: COLORS.textMuted, marginTop: 10 },
  rsvpRow: { flexDirection: "row", marginTop: 10, gap: 8 },
  rsvpButton: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 8,
    gap: 4,
  },
  rsvpSelected: { backgroundColor: COLORS.primary },
  rsvpText: { fontSize: 13, fontWeight: "600", color: COLORS.primary },
  myStatus: { fontSize: 12, color: COLORS.success, fontWeight: "700", marginTop: 6 },
});
