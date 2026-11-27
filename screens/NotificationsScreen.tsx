import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import AppButton from "@/components/AppButton";
import EmptyState from "@/components/EmptyState";
import ScreenHeader from "@/components/ScreenHeader";
import { COLORS, SHADOW } from "@/constants/COLOR";
import { auth } from "@/firebaseConfig";
import {
  useCommunities,
  useJoinRequestsFor,
  useNotifications,
  useUid,
  useUserProfile,
} from "@/hooks/use-data";
import { ScreenProps } from "@/navigation/types";
import { approveJoinRequest, declineJoinRequest, isOrganizer } from "@/services/communities";
import {
  deleteNotification,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/services/notifications";
import { AppNotification } from "@/types/models";
import { showAlert } from "@/utils/dialog";
import { formatMessageTime, friendlyDatabaseError } from "@/utils/format";
import { notifySuccess, notifyWarning } from "@/utils/haptics";

export default function NotificationsScreen({ navigation }: ScreenProps<"Notifications">) {
  const uid = useUid();
  const { profile } = useUserProfile(uid);
  const { notifications, unreadCount, loading } = useNotifications(uid);
  const { communities } = useCommunities();
  const [busyId, setBusyId] = useState<string | null>(null);

  const organizedIds = useMemo(
    () => communities.filter((c) => isOrganizer(c, uid)).map((c) => c.id),
    [communities, uid]
  );
  const pendingRequests = useJoinRequestsFor(organizedIds);

  const pendingKeys = useMemo(
    () => new Set(pendingRequests.map((r) => `${r.communityId}:${r.userId}`)),
    [pendingRequests]
  );

  const myName = profile?.name || auth.currentUser?.displayName || "Organizer";

  const handleOpen = (n: AppNotification) => {
    markNotificationRead(uid, n.id);
    if (n.type === "message") {
      if (n.communityId) {
        navigation.navigate("Chat", {
          mode: "community",
          communityId: n.communityId,
          title: n.communityName || "Community",
        });
      } else if (n.senderId) {
        navigation.navigate("Chat", {
          mode: "direct",
          otherUserId: n.senderId,
          otherUserName: n.senderName || "Student",
        });
      }
    } else if (n.communityId) {
      navigation.navigate("CommunityDetails", { communityId: n.communityId });
    }
  };

  const handleDecision = async (n: AppNotification, accept: boolean) => {
    if (!n.communityId || !n.requesterId) return;
    const community = communities.find((c) => c.id === n.communityId);
    if (!community) return;

    setBusyId(n.id);
    try {
      if (accept) {
        await approveJoinRequest(community, n.requesterId, myName);
        notifySuccess();
      } else {
        await declineJoinRequest(community, n.requesterId);
        notifyWarning();
      }
      await markNotificationRead(uid, n.id);
    } catch (e) {
      showAlert("Error", friendlyDatabaseError(e, "Could not update join request."));
    } finally {
      setBusyId(null);
    }
  };

  const iconFor = (type: AppNotification["type"]) => {
    switch (type) {
      case "join_request":
        return { name: "person-add" as const, color: COLORS.primary };
      case "join_approved":
        return { name: "checkmark-circle" as const, color: COLORS.success };
      case "join_declined":
      case "member_removed":
        return { name: "close-circle" as const, color: COLORS.danger };
      case "session":
        return { name: "calendar" as const, color: COLORS.accent };
      default:
        return { name: "chatbubble-ellipses" as const, color: COLORS.primary };
    }
  };

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Notifications"
        subtitle={unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}
        onBack={() => navigation.goBack()}
        right={
          unreadCount > 0 ? (
            <TouchableOpacity
              onPress={() => markAllNotificationsRead(uid, notifications)}
              hitSlop={10}
              style={styles.markAll}
            >
              <Text style={styles.markAllText}>Mark all read</Text>
            </TouchableOpacity>
          ) : null
        }
      />

      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(n) => n.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const ic = iconFor(item.type);
            const isActionableRequest =
              item.type === "join_request" &&
              !!item.communityId &&
              !!item.requesterId &&
              pendingKeys.has(`${item.communityId}:${item.requesterId}`);

            return (
              <TouchableOpacity
                style={[styles.card, !item.read && styles.unreadCard]}
                activeOpacity={0.85}
                onPress={() => handleOpen(item)}
              >
                <View style={styles.row}>
                  <View style={[styles.iconWrap, { backgroundColor: ic.color + "1A" }]}>
                    <Ionicons name={ic.name} size={22} color={ic.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.topRow}>
                      <Text style={[styles.title, !item.read && styles.unreadTitle]} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={styles.time}>{formatMessageTime(item.createdAt)}</Text>
                    </View>
                    <Text style={styles.body}>{item.body}</Text>
                  </View>
                  {!item.read && <View style={styles.dot} />}
                  <TouchableOpacity
                    onPress={() => deleteNotification(uid, item.id)}
                    hitSlop={10}
                    style={{ marginLeft: 8 }}
                  >
                    <Ionicons name="close" size={18} color={COLORS.textMuted} />
                  </TouchableOpacity>
                </View>

                {isActionableRequest && (
                  <View style={styles.actions}>
                    <AppButton
                      title="Accept"
                      icon="checkmark"
                      small
                      loading={busyId === item.id}
                      onPress={() => handleDecision(item, true)}
                      style={{ flex: 1 }}
                    />
                    <AppButton
                      title="Decline"
                      icon="close"
                      variant="danger"
                      small
                      disabled={busyId === item.id}
                      onPress={() => handleDecision(item, false)}
                      style={{ flex: 1 }}
                    />
                  </View>
                )}
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              icon="notifications-off-outline"
              title="No notifications yet"
              subtitle="Join requests, new messages, and study sessions will appear here."
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  markAll: {
    backgroundColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  markAllText: { color: COLORS.white, fontSize: 12, fontWeight: "700" },
  list: { padding: 16, paddingBottom: 40 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    ...SHADOW,
  },
  unreadCard: {
    backgroundColor: "#F8FAFF",
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
  },
  row: { flexDirection: "row", alignItems: "flex-start" },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  topRow: { flexDirection: "row", alignItems: "center" },
  title: { flex: 1, fontSize: 15, fontWeight: "600", color: COLORS.text },
  unreadTitle: { fontWeight: "800" },
  time: { fontSize: 11, color: COLORS.textMuted, marginLeft: 8 },
  body: { fontSize: 13, color: COLORS.textMuted, marginTop: 3, lineHeight: 18 },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
    marginLeft: 8,
    marginTop: 6,
  },
  actions: { flexDirection: "row", gap: 10, marginTop: 12 },
});
