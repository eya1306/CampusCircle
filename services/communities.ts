import { onValue, push, ref, remove, set, Unsubscribe, update } from "firebase/database";
import { db } from "@/firebaseConfig";
import { notifyUsers } from "@/services/notifications";
import { Community, CommunityCategory, JoinRequest, MemberRole } from "@/types/models";

function toCommunity(id: string, data: any): Community {
  return {
    id,
    name: data?.name ?? "Untitled",
    category: data?.category ?? "study_group",
    subject: data?.subject ?? "",
    description: data?.description ?? "",
    isPublic: data?.isPublic !== false,
    createdBy: data?.createdBy ?? "",
    createdAt: data?.createdAt ?? 0,
    members: data?.members ?? {},
  };
}

// ---------- helpers ----------
export const memberCount = (c?: Community | null) => Object.keys(c?.members ?? {}).length;
export const isMember = (c: Community | null | undefined, uid?: string) =>
  !!uid && !!c?.members?.[uid];
export const isOrganizer = (c: Community | null | undefined, uid?: string) =>
  !!uid && c?.members?.[uid]?.role === "organizer";
export const organizerCount = (c?: Community | null) =>
  Object.values(c?.members ?? {}).filter((m) => m.role === "organizer").length;
export const getOrganizerIds = (c?: Community | null) =>
  Object.entries(c?.members ?? {})
    .filter(([, m]) => m.role === "organizer")
    .map(([id]) => id);

// ---------- subscriptions ----------
export function subscribeCommunities(
  cb: (list: Community[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  return onValue(
    ref(db, "communities"),
    (snap) => {
      const data = snap.val() ?? {};
      const list = Object.entries(data).map(([id, c]) => toCommunity(id, c));
      list.sort((a, b) => b.createdAt - a.createdAt);
      cb(list);
    },
    (err) => {
      console.log("SUBSCRIBE COMMUNITIES ERROR", err);
      onError?.(err);
    }
  );
}

export function subscribeCommunity(
  id: string,
  cb: (c: Community | null) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  return onValue(
    ref(db, `communities/${id}`),
    (snap) => {
      cb(snap.exists() ? toCommunity(id, snap.val()) : null);
    },
    (err) => {
      console.log("SUBSCRIBE COMMUNITY ERROR", err);
      onError?.(err);
    }
  );
}

export function subscribeJoinRequests(
  communityId: string,
  cb: (requests: JoinRequest[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  return onValue(
    ref(db, `joinRequests/${communityId}`),
    (snap) => {
      const data = snap.val() ?? {};
      const list: JoinRequest[] = Object.entries(data).map(([userId, r]: [string, any]) => ({
        userId,
        userName: r?.userName ?? "Student",
        userMajor: r?.userMajor ?? "",
        userUniversity: r?.userUniversity ?? "",
        communityId,
        communityName: r?.communityName ?? "",
        createdAt: r?.createdAt ?? 0,
      }));
      list.sort((a, b) => b.createdAt - a.createdAt);
      cb(list);
    },
    (err) => {
      onError?.(err);
      cb([]);
    }
  );
}

export function subscribeMyJoinRequest(
  communityId: string,
  uid: string,
  cb: (hasPending: boolean) => void
): Unsubscribe {
  return onValue(
    ref(db, `joinRequests/${communityId}/${uid}`),
    (snap) => cb(snap.exists()),
    () => cb(false)
  );
}

// ---------- mutations ----------
export async function createCommunity(
  uid: string,
  input: {
    name: string;
    category: CommunityCategory;
    subject: string;
    description: string;
    isPublic: boolean;
  }
): Promise<string> {
  const newRef = push(ref(db, "communities"));
  const now = Date.now();
  await set(newRef, {
    ...input,
    createdBy: uid,
    createdAt: now,
    members: { [uid]: { role: "organizer", joinedAt: now } },
  });
  return newRef.key as string;
}

export async function updateCommunity(
  id: string,
  data: Partial<Pick<Community, "name" | "category" | "subject" | "description" | "isPublic">>
) {
  await update(ref(db, `communities/${id}`), data);
}

/** Submits a join request and notifies all organizers of the community. */
export async function requestToJoinCommunity(
  community: Community,
  user: { id: string; name: string; major?: string; university?: string }
) {
  await set(ref(db, `joinRequests/${community.id}/${user.id}`), {
    userId: user.id,
    userName: user.name,
    userMajor: user.major ?? "",
    userUniversity: user.university ?? "",
    communityName: community.name,
    createdAt: Date.now(),
  });

  const organizers = getOrganizerIds(community).filter((id) => id !== user.id);
  await notifyUsers(organizers, {
    type: "join_request",
    title: `Join request · ${community.name}`,
    body: `${user.name} wants to join ${community.name}.`,
    communityId: community.id,
    communityName: community.name,
    requesterId: user.id,
    senderId: user.id,
    senderName: user.name,
  });
}

export async function cancelJoinRequest(communityId: string, uid: string) {
  await remove(ref(db, `joinRequests/${communityId}/${uid}`));
}

/** Organizer only: accepts a pending join request and notifies the student. */
export async function approveJoinRequest(
  community: Community,
  requesterId: string,
  approverName: string
) {
  await update(ref(db), {
    [`communities/${community.id}/members/${requesterId}`]: {
      role: "member",
      joinedAt: Date.now(),
    },
    [`joinRequests/${community.id}/${requesterId}`]: null,
  });

  await notifyUsers([requesterId], {
    type: "join_approved",
    title: `Request accepted · ${community.name}`,
    body: `${approverName} approved your request to join ${community.name}.`,
    communityId: community.id,
    communityName: community.name,
  });
}

/** Organizer only: declines a pending join request and notifies the student. */
export async function declineJoinRequest(community: Community, requesterId: string) {
  await remove(ref(db, `joinRequests/${community.id}/${requesterId}`));

  await notifyUsers([requesterId], {
    type: "join_declined",
    title: `Request declined · ${community.name}`,
    body: `Your request to join ${community.name} was not approved.`,
    communityId: community.id,
    communityName: community.name,
  });
}

export async function leaveCommunity(id: string, uid: string) {
  await remove(ref(db, `communities/${id}/members/${uid}`));
}

/** Organizer only. */
export async function addMembers(id: string, uids: string[], communityName?: string) {
  const now = Date.now();
  const updates: Record<string, any> = {};
  uids.forEach((uid) => {
    updates[`communities/${id}/members/${uid}`] = { role: "member", joinedAt: now };
    updates[`joinRequests/${id}/${uid}`] = null;
  });
  await update(ref(db), updates);

  if (communityName) {
    await notifyUsers(uids, {
      type: "join_approved",
      title: `Added to ${communityName}`,
      body: `You were added as a member of ${communityName}.`,
      communityId: id,
      communityName,
    });
  }
}

/** Organizer only. */
export async function removeMember(id: string, uid: string, communityName?: string) {
  await remove(ref(db, `communities/${id}/members/${uid}`));
  if (communityName) {
    await notifyUsers([uid], {
      type: "member_removed",
      title: `Removed from ${communityName}`,
      body: `An organizer removed you from ${communityName}.`,
      communityId: id,
      communityName,
    });
  }
}

/** Organizer only. */
export async function setMemberRole(id: string, uid: string, role: MemberRole) {
  await set(ref(db, `communities/${id}/members/${uid}/role`), role);
}

/** Organizer only: removes the community, its discussion, requests and sessions. */
export async function deleteCommunity(id: string) {
  await update(ref(db), {
    [`messages/${id}`]: null,
    [`sessions/${id}`]: null,
    [`lastMessages/${id}`]: null,
    [`joinRequests/${id}`]: null,
    [`communities/${id}`]: null,
  });
}
