import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ActionSheetModal, { ActionOption } from "@/components/ActionSheetModal";
import AppButton from "@/components/AppButton";
import Avatar from "@/components/Avatar";
import EmptyState from "@/components/EmptyState";
import ErrorBanner from "@/components/ErrorBanner";
import ScreenHeader from "@/components/ScreenHeader";
import SessionCard from "@/components/SessionCard";
import UserRow from "@/components/UserRow";
import { getCategory } from "@/constants/categories";
import { COLORS, SHADOW } from "@/constants/COLOR";
import { auth } from "@/firebaseConfig";
import {
  useCommunity,
  useJoinRequests,
  useMyJoinRequest,
  useSessions,
  useUid,
  useUserProfile,
  useUsers,
} from "@/hooks/use-data";
import { ScreenProps } from "@/navigation/types";
import {
  addMembers,
  approveJoinRequest,
  cancelJoinRequest,
  declineJoinRequest,
  deleteCommunity,
  isMember,
  isOrganizer,
  leaveCommunity,
  memberCount,
  organizerCount,
  removeMember,
  requestToJoinCommunity,
  setMemberRole,
} from "@/services/communities";
import { deleteSession, isUpcoming, setRsvp } from "@/services/sessions";
import { JoinRequest, MemberRole, RsvpStatus, StudySession } from "@/types/models";
import { showAlert, showConfirm } from "@/utils/dialog";
import { friendlyDatabaseError } from "@/utils/format";
import { notifySuccess, notifyWarning, tapLight } from "@/utils/haptics";

type Tab = "sessions" | "members";

export default function CommunityDetailsScreen({ route, navigation }: ScreenProps<"CommunityDetails">) {
  const { communityId } = route.params;
  const uid = useUid();
  const insets = useSafeAreaInsets();
  const { profile: me } = useUserProfile(uid);
  const { community, loading, error } = useCommunity(communityId);
  const sessions = useSessions(communityId);
  const { users, byId } = useUsers();

  const member = isMember(community, uid);
  const organizer = isOrganizer(community, uid);
  const joinRequests = useJoinRequests(communityId, organizer);
  const hasPendingRequest = useMyJoinRequest(communityId, uid);

  const [tab, setTab] = useState<Tab>("sessions");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [addVisible, setAddVisible] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [addSearch, setAddSearch] = useState("");
  const [sheet, setSheet] = useState<{ title?: string; options: ActionOption[] } | null>(null);

  const members = useMemo(
    () =>
      Object.entries(community?.members ?? {})
        .map(([id, m]) => ({ id, role: m.role as MemberRole, profile: byId[id] }))
        .sort(
          (a, b) =>
            Number(b.role === "organizer") - Number(a.role === "organizer") ||
            (a.profile?.name ?? "").localeCompare(b.profile?.name ?? "")
        ),
    [community, byId]
  );

  const candidates = useMemo(() => {
    const q = addSearch.trim().toLowerCase();
    return users.filter(
      (u) =>
        !community?.members?.[u.id] &&
        (!q || [u.name, u.major, u.email].join(" ").toLowerCase().includes(q))
    );
  }, [users, community, addSearch]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={COLORS.primary} />
      </View>
    );
  }

  if (!community) {
    return (
      <View style={styles.container}>
        <ScreenHeader title="Community" onBack={() => navigation.goBack()} />
        <View style={{ padding: 16 }}>
          <ErrorBanner message={error} />
          <EmptyState icon="alert-circle-outline" title="This community could not be loaded" />
        </View>
      </View>
    );
  }

  const count = memberCount(community);
  const cat = getCategory(community.category);
  const upcoming = sessions.filter(isUpcoming);
  const past = sessions.filter((s) => !isUpcoming(s)).reverse();
  const creatorName = byId[community.createdBy]?.name;
  const myName = me?.name || auth.currentUser?.displayName || "Student";

  const run = async (action: () => Promise<void>, errorMessage: string) => {
    setBusy(true);
    setActionError(null);
    try {
      await action();
    } catch (e) {
      console.log(e);
      const msg = friendlyDatabaseError(e, errorMessage);
      setActionError(msg);
      showAlert("Error", msg);
    } finally {
      setBusy(false);
    }
  };

  // ---------- join requests & membership ----------
  const handleRequestJoin = () =>
    run(async () => {
      await requestToJoinCommunity(community, {
        id: uid,
        name: myName,
        major: me?.major,
        university: me?.university,
      });
      notifySuccess();
      showAlert(
        "Request sent",
        `The organizer of ${community.name} has been notified and will review your request.`
      );
    }, "Could not send join request.");

  const handleCancelRequest = () =>
    run(async () => {
      await cancelJoinRequest(communityId, uid);
      tapLight();
    }, "Could not cancel your request.");

  const handleApproveRequest = (req: JoinRequest) =>
    run(async () => {
      await approveJoinRequest(community, req.userId, myName);
      notifySuccess();
    }, "Could not accept this request.");

  const handleDeclineRequest = (req: JoinRequest) =>
    run(async () => {
      await declineJoinRequest(community, req.userId);
      notifyWarning();
    }, "Could not decline this request.");

  const confirmRemoveMember = (memberId: string, name: string) =>
    showConfirm(
      "Remove member?",
      `Remove ${name} from ${community.name}? They will no longer be able to access group messages.`,
      () =>
        run(async () => {
          await removeMember(communityId, memberId, community.name);
          notifyWarning();
        }, "Could not remove this member."),
      { confirmText: "Remove", destructive: true }
    );

  const confirmDelete = () =>
    showConfirm(
      "Delete community?",
      "The community, its discussion and all its sessions will be permanently deleted.",
      () =>
        run(async () => {
          await deleteCommunity(communityId);
          navigation.goBack();
        }, "Could not delete the community."),
      { confirmText: "Delete", destructive: true }
    );

  const handleLeave = () => {
    if (organizer && count === 1) {
      confirmDelete();
      return;
    }
    if (organizer && organizerCount(community) === 1) {
      showAlert(
        "Choose another organizer",
        "You are the only organizer. Make another member an organizer before leaving."
      );
      return;
    }
    showConfirm(
      "Leave community?",
      `You will leave ${community.name}.`,
      () => run(() => leaveCommunity(communityId, uid), "Could not leave the community."),
      { confirmText: "Leave", destructive: true }
    );
  };

  const openManageMenu = () =>
    setSheet({
      title: "Manage community",
      options: [
        { label: "Add members", onPress: () => setAddVisible(true) },
        { label: "Delete community", destructive: true, onPress: confirmDelete },
      ],
    });

  const openMemberMenu = (memberId: string, role: MemberRole, name: string) =>
    setSheet({
      title: name,
      options: [
        {
          label: role === "organizer" ? "Remove organizer role" : "Make organizer",
          onPress: () =>
            run(
              () => setMemberRole(communityId, memberId, role === "organizer" ? "member" : "organizer"),
              "Could not change the role."
            ),
        },
        {
          label: "Remove from community",
          destructive: true,
          onPress: () => confirmRemoveMember(memberId, name),
        },
      ],
    });

  const confirmAddMembers = () => {
    if (selected.length === 0) {
      showAlert("No one selected", "Select at least one student to add.");
      return;
    }
    run(async () => {
      await addMembers(communityId, selected, community.name);
      notifySuccess();
      setSelected([]);
      setAddSearch("");
      setAddVisible(false);
    }, "Could not add members.");
  };

  // ---------- sessions ----------
  const handleRsvp = (s: StudySession, status: RsvpStatus | null) => {
    tapLight();
    setRsvp(communityId, s.id, uid, status).catch((e) => {
      const msg = friendlyDatabaseError(e, "Could not save your answer.");
      setActionError(msg);
      showAlert("Error", msg);
    });
  };

  const handleDeleteSession = (s: StudySession) =>
    showConfirm(
      "Delete session?",
      s.title,
      () => run(() => deleteSession(communityId, s.id), "Could not delete the session."),
      { confirmText: "Delete", destructive: true }
    );

  const renderSession = (s: StudySession) => (
    <SessionCard
      key={s.id}
      session={s}
      uid={uid}
      canRsvp={member}
      canManage={organizer}
      onRsvp={(status) => handleRsvp(s, status)}
      onDelete={() => handleDeleteSession(s)}
    />
  );

  return (
    <View style={styles.container}>
      <ScreenHeader
        title={community.name}
        subtitle={`${cat.label}${community.subject ? ` · ${community.subject}` : ""}`}
        onBack={() => navigation.goBack()}
        right={
          organizer ? (
            <TouchableOpacity onPress={openManageMenu} hitSlop={10}>
              <Ionicons name="ellipsis-vertical" size={22} color={COLORS.white} />
            </TouchableOpacity>
          ) : null
        }
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <ErrorBanner message={error || actionError} />

        {/* About */}
        <View style={styles.hero}>
          <View style={[styles.heroIcon, { backgroundColor: cat.color + "1A" }]}>
            <Ionicons name={cat.icon} size={30} color={cat.color} />
          </View>
          <Text style={styles.description}>{community.description || "No description yet."}</Text>
          <View style={styles.metaRow}>
            <Meta icon="people-outline" text={`${count} member${count === 1 ? "" : "s"}`} />
            <Meta
              icon={community.isPublic ? "globe-outline" : "lock-closed-outline"}
              text={community.isPublic ? "Public" : "Private"}
            />
            {creatorName ? <Meta icon="person-outline" text={`by ${creatorName}`} /> : null}
          </View>

          {member ? (
            <View style={styles.actions}>
              <AppButton
                title="Open discussion"
                icon="chatbubbles-outline"
                style={{ flex: 1 }}
                onPress={() =>
                  navigation.navigate("Chat", { mode: "community", communityId, title: community.name })
                }
              />
              <AppButton title="Leave" variant="danger" onPress={handleLeave} disabled={busy} />
            </View>
          ) : hasPendingRequest ? (
            <View style={{ marginTop: 14 }}>
              <View style={styles.pendingBanner}>
                <Ionicons name="time-outline" size={18} color="#B45309" />
                <Text style={styles.pendingText}>
                  Join request pending organizer approval.
                </Text>
              </View>
              <AppButton
                title="Cancel request"
                variant="outline"
                small
                onPress={handleCancelRequest}
                loading={busy}
                style={{ marginTop: 8 }}
              />
            </View>
          ) : community.isPublic ? (
            <AppButton
              title="Request to join"
              icon="person-add-outline"
              onPress={handleRequestJoin}
              loading={busy}
              style={{ marginTop: 14 }}
            />
          ) : (
            <Text style={styles.privateNote}>
              This community is private. Ask an organizer to add you.
            </Text>
          )}
        </View>

        {/* Pending join requests alert for organizers */}
        {organizer && joinRequests.length > 0 && (
          <View style={styles.requestsBox}>
            <View style={styles.requestsHeader}>
              <Ionicons name="person-add" size={18} color={COLORS.primary} />
              <Text style={styles.requestsTitle}>
                Pending join requests ({joinRequests.length})
              </Text>
            </View>
            {joinRequests.map((req) => {
              const requester = byId[req.userId];
              const reqName = requester?.name || req.userName;
              const reqInfo = [requester?.major || req.userMajor, requester?.university || req.userUniversity]
                .filter(Boolean)
                .join(" · ");
              return (
                <View key={req.userId} style={styles.reqItem}>
                  <TouchableOpacity
                    style={styles.reqTop}
                    onPress={() => navigation.navigate("StudentProfile", { userId: req.userId })}
                  >
                    <Avatar name={reqName} uri={requester?.profileImage} size={40} />
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={styles.reqName}>{reqName}</Text>
                      {reqInfo ? <Text style={styles.reqInfo}>{reqInfo}</Text> : null}
                    </View>
                  </TouchableOpacity>
                  <View style={styles.reqBtns}>
                    <AppButton
                      title="Accept"
                      icon="checkmark"
                      small
                      disabled={busy}
                      onPress={() => handleApproveRequest(req)}
                      style={{ flex: 1 }}
                    />
                    <AppButton
                      title="Decline"
                      icon="close"
                      variant="danger"
                      small
                      disabled={busy}
                      onPress={() => handleDeclineRequest(req)}
                      style={{ flex: 1 }}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Tabs */}
        <View style={styles.tabs}>
          {(["sessions", "members"] as Tab[]).map((t) => (
            <TouchableOpacity
              key={t}
              style={[styles.tab, tab === t && styles.tabActive]}
              onPress={() => setTab(t)}
            >
              <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
                {t === "sessions"
                  ? `Sessions (${upcoming.length})`
                  : `Members (${count})${organizer && joinRequests.length > 0 ? ` · ${joinRequests.length} req` : ""}`}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {tab === "sessions" ? (
          <View>
            {organizer && (
              <AppButton
                title="Schedule a session"
                icon="calendar-outline"
                variant="ghost"
                style={{ marginBottom: 12 }}
                onPress={() =>
                  navigation.navigate("CreateSession", { communityId, communityName: community.name })
                }
              />
            )}
            {!member && upcoming.length > 0 && (
              <Text style={styles.hint}>Join this community to RSVP to its sessions.</Text>
            )}
            {upcoming.length === 0 ? (
              <EmptyState
                icon="calendar-outline"
                title="No upcoming sessions"
                subtitle={
                  organizer
                    ? "Schedule the first one for your members."
                    : "Organizers haven't scheduled anything yet."
                }
              />
            ) : (
              upcoming.map(renderSession)
            )}
            {past.length > 0 && (
              <>
                <Text style={styles.subTitle}>Past sessions</Text>
                {past.slice(0, 10).map(renderSession)}
              </>
            )}
          </View>
        ) : (
          <View>
            {organizer && (
              <AppButton
                title="Add members"
                icon="person-add-outline"
                variant="ghost"
                style={{ marginBottom: 12 }}
                onPress={() => setAddVisible(true)}
              />
            )}
            {members.map((m) => {
              const name = m.profile?.name ?? "Student";
              const isMe = m.id === uid;
              return (
                <UserRow
                  key={m.id}
                  name={isMe ? `${name} (you)` : name}
                  uri={m.profile?.profileImage}
                  online={m.profile?.isActive}
                  subtitle={[m.profile?.major, m.profile?.year].filter(Boolean).join(" · ")}
                  onPress={() => navigation.navigate("StudentProfile", { userId: m.id })}
                  right={
                    <View style={styles.memberRight}>
                      {m.role === "organizer" && (
                        <View style={styles.roleBadge}>
                          <Text style={styles.roleText}>Organizer</Text>
                        </View>
                      )}
                      {organizer && !isMe && (
                        <>
                          <TouchableOpacity
                            onPress={() => confirmRemoveMember(m.id, name)}
                            hitSlop={8}
                            style={styles.removeBtn}
                          >
                            <Ionicons name="person-remove-outline" size={18} color={COLORS.danger} />
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => openMemberMenu(m.id, m.role, name)} hitSlop={8}>
                            <Ionicons name="ellipsis-horizontal" size={20} color={COLORS.textMuted} />
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
                  }
                />
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Add members (organizers) */}
      <Modal visible={addVisible} animationType="slide" transparent onRequestClose={() => setAddVisible(false)}>
        <View style={styles.modalBackground}>
          <View style={[styles.modal, { paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add members</Text>
              <TouchableOpacity onPress={() => setAddVisible(false)} hitSlop={10}>
                <Ionicons name="close" size={26} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.modalSearch}
              placeholder="Search students"
              placeholderTextColor={COLORS.textMuted}
              value={addSearch}
              onChangeText={setAddSearch}
            />
            <FlatList
              data={candidates}
              keyExtractor={(u) => u.id}
              style={{ maxHeight: 380 }}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => {
                const isSelected = selected.includes(item.id);
                return (
                  <UserRow
                    name={item.name}
                    uri={item.profileImage}
                    subtitle={item.major || item.email}
                    selected={isSelected}
                    onPress={() =>
                      setSelected((prev) =>
                        isSelected ? prev.filter((id) => id !== item.id) : [...prev, item.id]
                      )
                    }
                    right={
                      <Ionicons
                        name={isSelected ? "checkmark-circle" : "ellipse-outline"}
                        size={24}
                        color={isSelected ? COLORS.primary : COLORS.border}
                      />
                    }
                  />
                );
              }}
              ListEmptyComponent={<EmptyState icon="people-outline" title="No students to add" />}
            />
            <AppButton
              title={
                selected.length
                  ? `Add ${selected.length} member${selected.length > 1 ? "s" : ""}`
                  : "Add members"
              }
              onPress={confirmAddMembers}
              loading={busy}
              style={{ marginTop: 12 }}
            />
          </View>
        </View>
      </Modal>

      <ActionSheetModal
        visible={!!sheet}
        title={sheet?.title}
        options={sheet?.options ?? []}
        onClose={() => setSheet(null)}
      />
    </View>
  );
}

function Meta({ icon, text }: { icon: any; text: string }) {
  return (
    <View style={styles.meta}>
      <Ionicons name={icon} size={14} color={COLORS.textMuted} />
      <Text style={styles.metaText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: COLORS.background },
  scroll: { padding: 16, paddingBottom: 40 },
  hero: { backgroundColor: COLORS.card, borderRadius: 18, padding: 16, ...SHADOW },
  heroIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  description: { fontSize: 15, color: COLORS.text, lineHeight: 22 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", marginTop: 12, gap: 14 },
  meta: { flexDirection: "row", alignItems: "center" },
  metaText: { fontSize: 13, color: COLORS.textMuted, marginLeft: 4 },
  actions: { flexDirection: "row", gap: 10, marginTop: 14 },
  privateNote: { marginTop: 14, color: COLORS.textMuted, fontStyle: "italic" },
  pendingBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF3C7",
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  pendingText: { flex: 1, fontSize: 13, fontWeight: "600", color: "#92400E" },
  requestsBox: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 14,
    marginTop: 14,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    ...SHADOW,
  },
  requestsHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  requestsTitle: { fontSize: 15, fontWeight: "800", color: COLORS.text },
  reqItem: {
    paddingTop: 10,
    marginTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  reqTop: { flexDirection: "row", alignItems: "center" },
  reqName: { fontSize: 15, fontWeight: "700", color: COLORS.text },
  reqInfo: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  reqBtns: { flexDirection: "row", gap: 10, marginTop: 10 },
  tabs: {
    flexDirection: "row",
    backgroundColor: COLORS.primaryLight,
    borderRadius: 12,
    padding: 4,
    marginTop: 18,
    marginBottom: 14,
  },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: "center" },
  tabActive: { backgroundColor: COLORS.white, ...SHADOW },
  tabText: { fontWeight: "600", color: COLORS.textMuted, fontSize: 13 },
  tabTextActive: { color: COLORS.primary },
  hint: { fontSize: 13, color: COLORS.textMuted, marginBottom: 10 },
  subTitle: { fontSize: 15, fontWeight: "700", color: COLORS.textMuted, marginTop: 10, marginBottom: 10 },
  memberRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  removeBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: "#FEF2F2",
  },
  roleBadge: { backgroundColor: "#FEF3C7", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  roleText: { fontSize: 11, fontWeight: "700", color: "#B45309" },
  modalBackground: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "flex-end" },
  modal: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 16,
  },
  modalHeader: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  modalTitle: { flex: 1, fontSize: 20, fontWeight: "800", color: COLORS.text },
  modalSearch: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    height: 44,
    marginBottom: 10,
    color: COLORS.text,
  },
});
