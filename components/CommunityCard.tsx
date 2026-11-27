import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { getCategory } from "@/constants/categories";
import { COLORS, SHADOW } from "@/constants/COLOR";
import { isMember, isOrganizer, memberCount } from "@/services/communities";
import { Community } from "@/types/models";

type Props = {
  community: Community;
  uid: string;
  unreadCount?: number;
  pendingCount?: number;
  onPress: () => void;
};

export default function CommunityCard({
  community,
  uid,
  unreadCount = 0,
  pendingCount = 0,
  onPress,
}: Props) {
  const cat = getCategory(community.category);
  const count = memberCount(community);
  const joined = isMember(community, uid);
  const organizer = isOrganizer(community, uid);

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      <View style={[styles.icon, { backgroundColor: cat.color + "1A" }]}>
        <Ionicons name={cat.icon} size={26} color={cat.color} />
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={1}>
            {community.name}
          </Text>
          {!community.isPublic && (
            <Ionicons name="lock-closed" size={14} color={COLORS.textMuted} style={{ marginLeft: 6 }} />
          )}
        </View>
        <Text style={styles.meta} numberOfLines={1}>
          <Text style={{ color: cat.color, fontWeight: "700" }}>{cat.label}</Text>
          {community.subject ? ` · ${community.subject}` : ""}
        </Text>
        {community.description ? (
          <Text style={styles.description} numberOfLines={2}>
            {community.description}
          </Text>
        ) : null}
        <View style={styles.footer}>
          <Ionicons name="people-outline" size={14} color={COLORS.textMuted} />
          <Text style={styles.footerText}>
            {count} member{count === 1 ? "" : "s"}
          </Text>
          {pendingCount > 0 && (
            <View style={[styles.countPill, { backgroundColor: COLORS.accent, marginRight: 6 }]}>
              <Text style={styles.countPillText}>
                {pendingCount} req{pendingCount > 1 ? "s" : ""}
              </Text>
            </View>
          )}
          {unreadCount > 0 && (
            <View style={[styles.countPill, { marginRight: 6 }]}>
              <Text style={styles.countPillText}>{unreadCount > 99 ? "99+" : unreadCount}</Text>
            </View>
          )}
          {joined && (
            <View style={[styles.badge, organizer && { backgroundColor: "#FEF3C7" }]}>
              <Text style={[styles.badgeText, organizer && { color: "#B45309" }]}>
                {organizer ? "Organizer" : "Joined"}
              </Text>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    ...SHADOW,
  },
  icon: {
    width: 52,
    height: 52,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  titleRow: { flexDirection: "row", alignItems: "center" },
  name: { fontSize: 16, fontWeight: "700", color: COLORS.text, flexShrink: 1 },
  meta: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  description: { fontSize: 13, color: COLORS.text, marginTop: 6, lineHeight: 18 },
  footer: { flexDirection: "row", alignItems: "center", marginTop: 8 },
  footerText: { fontSize: 12, color: COLORS.textMuted, marginLeft: 4, flex: 1 },
  badge: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: { fontSize: 11, fontWeight: "700", color: COLORS.primary },
  countPill: {
    minWidth: 22,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  countPillText: { color: COLORS.white, fontSize: 11, fontWeight: "800" },
});
