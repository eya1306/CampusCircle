import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import AppButton from "@/components/AppButton";
import Avatar from "@/components/Avatar";
import EmptyState from "@/components/EmptyState";
import ErrorBanner from "@/components/ErrorBanner";
import ScreenHeader from "@/components/ScreenHeader";
import SessionCard from "@/components/SessionCard";
import { getCategory } from "@/constants/categories";
import { COLORS, SHADOW } from "@/constants/COLOR";
import { useAuth } from "@/context/AuthContext";
import {
  useCommunities,
  useJoinRequestsFor,
  useLastMessagesFor,
  useNotifications,
  useSessionsFor,
  useUnreadCounts,
  useUserProfile,
  useUsers,
} from "@/hooks/use-data";
import { TabProps } from "@/navigation/types";
import { communityUnreadKey, directUnreadKey, subscribeUserChats } from "@/services/chat";
import {
  approveJoinRequest,
  declineJoinRequest,
  isMember,
  isOrganizer,
} from "@/services/communities";
import { isUpcoming } from "@/services/sessions";
import { Community, DirectChatSummary, JoinRequest } from "@/types/models";
import { showAlert } from "@/utils/dialog";
import { firstName, formatMessageTime, friendlyDatabaseError } from "@/utils/format";
import { notifySuccess, notifyWarning } from "@/utils/haptics";

type Conversation = {
  key: string;
  title: string;
  preview: string;
  time: number;
  unread: number;
  community?: Community;
  userId?: string;
  uri?: string;
  online?: boolean;
};

export default function HomeScreen({ navigation }: TabProps<"Home">) {
  const { user, uid } = useAuth();
  const { profile, error: profileError } = useUserProfile(uid);
  const { communities, error: communitiesError } = useCommunities();
  const { byId } = useUsers();
  const { counts: unreadCounts, total: totalUnread } = useUnreadCounts(uid);
  const { unreadCount: unreadNotifs } = useNotifications(uid);
  const dbError = profileError || communitiesError;

  const joined = useMemo(() => communities.filter((c) => isMember(c, uid)), [communities, uid]);
  const joinedIds = useMemo(() => joined.map((c) => c.id), [joined]);
  const organizedIds = useMemo(
    () => communities.filter((c) => isOrganizer(c, uid)).map((c) => c.id),
    [communities, uid]
  );

  const sessions = useSessionsFor(joinedIds);
  const lastMessages = useLastMessagesFor(joinedIds);
  const pendingRequests = useJoinRequestsFor(organizedIds);

  const [directChats, setDirectChats] = useState<DirectChatSummary[]>([]);
  const [busyReq, setBusyReq] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) return;
    return subscribeUserChats(uid, setDirectChats);
  }, [uid]);

  const upcoming = useMemo(() => sessions.filter(isUpcoming), [sessions]);

  const conversations = useMemo(() => {
    const items: Conversation[] = [];
    joined.forEach((c) => {
      const m = lastMessages[c.id];
      if (m) {
        const key = communityUnreadKey(c.id);
        items.push({
          key,
          title: c.name,
          preview: `${m.senderName}: ${m.text}`,
          time: m.createdAt,
          unread: unreadCounts[key] ?? 0,
          community: c,
        });
      }
    });
    directChats.forEach((d) => {
      const u = byId[d.otherUserId];
      const key = directUnreadKey(d.chatId);
      items.push({
        key,
        title: u?.name ?? d.otherUserName,
        preview: d.lastMessage,
        time: d.updatedAt,
        unread: unreadCounts[key] ?? 0,
        userId: d.otherUserId,
        uri: u?.profileImage,
        online: u?.isActive,
      });
    });
    return items.sort((a, b) => b.time - a.time).slice(0, 10);
  }, [joined, lastMessages, directChats, byId, unreadCounts]);

  const openConversation = (c: Conversation) => {
    if (c.community) {
      navigation.navigate("Chat", {
        mode: "community",
        communityId: c.community.id,
        title: c.community.name,
      });
    } else if (c.userId) {
      navigation.navigate("Chat", { mode: "direct", otherUserId: c.userId, otherUserName: c.title });
    }
  };

  const handleRequestDecision = async (req: JoinRequest, accept: boolean) => {
    const community = communities.find((c) => c.id === req.communityId);
    if (!community) return;
    const reqKey = `${req.communityId}:${req.userId}`;
    setBusyReq(reqKey);
    try {
      const myName = profile?.name || user?.displayName || "Organizer";
      if (accept) {
        await approveJoinRequest(community, req.userId, myName);
        notifySuccess();
      } else {
        await declineJoinRequest(community, req.userId);
        notifyWarning();
      }
    } catch (e) {
      showAlert("Error", friendlyDatabaseError(e, "Could not process join request."));
    } finally {
      setBusyReq(null);
    }
  };

  const communityName = (id: string) => joined.find((c) => c.id === id)?.name;

  return (
    <View style={styles.container}>
      <ScreenHeader
        title={`Hi, ${firstName(profile?.name || user?.displayName || undefined)} 👋`}
        subtitle={profile?.university || "Welcome to CampusCircle"}
        right={
          <TouchableOpacity
            onPress={() => navigation.navigate("Notifications")}
            hitSlop={10}
            style={styles.bellBtn}
          >
            <Ionicons name="notifications-outline" size={24} color={COLORS.white} />
            {unreadNotifs > 0 && (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>
                  {unreadNotifs > 99 ? "99+" : unreadNotifs}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        }
      >
        <View style={styles.stats}>
          <Stat icon="people" value={joined.length} label="Communities" />
          <Stat icon="calendar" value={upcoming.length} label="Upcoming" />
          <Stat icon="chatbubbles" value={totalUnread} label="Unread msgs" highlight={totalUnread > 0} />
        </View>
      </ScreenHeader>

      <ScrollView contentContainerStyle={styles.scroll}>
        <ErrorBanner message={dbError} />

        <View style={styles.actions}>
          <AppButton
            title="Discover"
            icon="compass-outline"
            variant="ghost"
            onPress={() => navigation.navigate("Discover")}
            style={{ flex: 1 }}
          />
          <AppButton
            title="New community"
            icon="add-circle-outline"
            onPress={() => navigation.navigate("CreateCommunity")}
            style={{ flex: 1 }}
          />
        </View>

        {pendingRequests.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Pending join requests</Text>
              <View style={styles.sectionBadge}>
                <Text style={styles.sectionBadgeText}>{pendingRequests.length}</Text>
              </View>
            </View>
            {pendingRequests.map((req) => {
              const reqKey = `${req.communityId}:${req.userId}`;
              const cName =
                communities.find((c) => c.id === req.communityId)?.name ||
                req.communityName ||
                "Community";
              const requester = byId[req.userId];
              return (
                <View key={reqKey} style={styles.requestCard}>
                  <TouchableOpacity
                    style={styles.requestTop}
                    onPress={() => navigation.navigate("StudentProfile", { userId: req.userId })}
                  >
                    <Avatar
                      name={requester?.name || req.userName}
                      uri={requester?.profileImage}
                      size={42}
                    />
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={styles.requestTitle} numberOfLines={1}>
                        {requester?.name || req.userName}
                      </Text>
                      <Text style={styles.requestSub} numberOfLines={1}>
                        wants to join <Text style={{ fontWeight: "700", color: COLORS.primary }}>{cName}</Text>
                      </Text>
                    </View>
                  </TouchableOpacity>
                  <View style={styles.requestActions}>
                    <AppButton
                      title="Accept"
                      icon="checkmark"
                      small
                      loading={busyReq === reqKey}
                      onPress={() => handleRequestDecision(req, true)}
                      style={{ flex: 1 }}
                    />
                    <AppButton
                      title="Decline"
                      icon="close"
                      variant="danger"
                      small
                      disabled={busyReq === reqKey}
                      onPress={() => handleRequestDecision(req, false)}
                      style={{ flex: 1 }}
                    />
                  </View>
                </View>
              );
            })}
          </>
        )}

        <Text style={styles.sectionTitle}>Upcoming sessions</Text>
        {upcoming.length === 0 ? (
          <EmptyState
            icon="calendar-outline"
            title="No upcoming sessions"
            subtitle="Sessions scheduled in your communities will appear here."
          />
        ) : (
          upcoming
            .slice(0, 5)
            .map((s) => (
              <SessionCard
                key={s.id}
                session={s}
                uid={uid}
                compact
                communityName={communityName(s.communityId)}
                onPress={() => navigation.navigate("CommunityDetails", { communityId: s.communityId })}
              />
            ))
        )}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent conversations</Text>
          {totalUnread > 0 && (
            <View style={[styles.sectionBadge, { backgroundColor: COLORS.primary }]}>
              <Text style={styles.sectionBadgeText}>{totalUnread} new</Text>
            </View>
          )}
        </View>
        {conversations.length === 0 ? (
          <EmptyState
            icon="chatbubbles-outline"
            title="No conversations yet"
            subtitle="Join a community or message a classmate to start chatting."
          />
        ) : (
          conversations.map((c) => {
            const cat = c.community ? getCategory(c.community.category) : null;
            const hasUnread = c.unread > 0;
            return (
              <TouchableOpacity
                key={c.key}
                style={[styles.convo, hasUnread && styles.convoUnread]}
                onPress={() => openConversation(c)}
              >
                {cat ? (
                  <View style={[styles.convoIcon, { backgroundColor: cat.color + "1A" }]}>
                    <Ionicons name={cat.icon} size={22} color={cat.color} />
                  </View>
                ) : (
                  <Avatar name={c.title} uri={c.uri} online={c.online} size={46} />
                )}
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <View style={styles.convoTop}>
                    <Text
                      style={[styles.convoTitle, hasUnread && styles.convoTitleUnread]}
                      numberOfLines={1}
                    >
                      {c.title}
                    </Text>
                    <Text style={[styles.convoTime, hasUnread && styles.convoTimeUnread]}>
                      {formatMessageTime(c.time)}
                    </Text>
                  </View>
                  <View style={styles.convoBottom}>
                    <Text
                      style={[styles.convoPreview, hasUnread && styles.convoPreviewUnread]}
                      numberOfLines={1}
                    >
                      {c.preview}
                    </Text>
                    {hasUnread && (
                      <View style={styles.unreadPill}>
                        <Text style={styles.unreadPillText}>
                          {c.unread > 99 ? "99+" : c.unread}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

function Stat({
  icon,
  value,
  label,
  highlight,
}: {
  icon: any;
  value: number;
  label: string;
  highlight?: boolean;
}) {
  return (
    <View style={[styles.stat, highlight && styles.statHighlight]}>
      <Ionicons name={icon} size={18} color={COLORS.white} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 16, paddingBottom: 32 },
  bellBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.16)",
    justifyContent: "center",
    alignItems: "center",
  },
  bellBadge: {
    position: "absolute",
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.danger,
    paddingHorizontal: 4,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: COLORS.primary,
  },
  bellBadgeText: { color: COLORS.white, fontSize: 10, fontWeight: "800" },
  stats: { flexDirection: "row", marginTop: 16, gap: 8 },
  stat: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 14,
    padding: 10,
    alignItems: "center",
  },
  statHighlight: {
    backgroundColor: "rgba(239,68,68,0.35)",
  },
  statValue: { color: COLORS.white, fontSize: 20, fontWeight: "800", marginTop: 2 },
  statLabel: { color: "#C7D2FE", fontSize: 11 },
  actions: { flexDirection: "row", gap: 10, marginBottom: 8 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 18, fontWeight: "800", color: COLORS.text, marginTop: 16, marginBottom: 10 },
  sectionBadge: {
    marginLeft: 8,
    marginTop: 6,
    backgroundColor: COLORS.accent,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  sectionBadgeText: { color: COLORS.white, fontSize: 12, fontWeight: "800" },
  requestCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    ...SHADOW,
  },
  requestTop: { flexDirection: "row", alignItems: "center" },
  requestTitle: { fontSize: 15, fontWeight: "700", color: COLORS.text },
  requestSub: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  requestActions: { flexDirection: "row", gap: 10, marginTop: 10 },
  convo: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    padding: 12,
    borderRadius: 14,
    marginBottom: 8,
    ...SHADOW,
  },
  convoUnread: {
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    backgroundColor: "#FAFbff",
  },
  convoIcon: { width: 46, height: 46, borderRadius: 14, justifyContent: "center", alignItems: "center" },
  convoTop: { flexDirection: "row", alignItems: "center" },
  convoTitle: { flex: 1, fontSize: 15, fontWeight: "600", color: COLORS.text },
  convoTitleUnread: { fontWeight: "800" },
  convoTime: { fontSize: 12, color: COLORS.textMuted, marginLeft: 8 },
  convoTimeUnread: { color: COLORS.primary, fontWeight: "700" },
  convoBottom: { flexDirection: "row", alignItems: "center", marginTop: 3 },
  convoPreview: { flex: 1, fontSize: 13, color: COLORS.textMuted },
  convoPreviewUnread: { color: COLORS.text, fontWeight: "700" },
  unreadPill: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 6,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
  },
  unreadPillText: { color: COLORS.white, fontSize: 11, fontWeight: "800" },
});
