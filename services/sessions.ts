import { onValue, push, ref, remove, set, Unsubscribe } from "firebase/database";
import { db } from "@/firebaseConfig";
import { notifyUsers } from "@/services/notifications";
import { RsvpStatus, StudySession } from "@/types/models";

function toSession(communityId: string, id: string, data: any): StudySession {
  return {
    id,
    communityId,
    title: data?.title ?? "Study session",
    description: data?.description ?? "",
    startsAt: data?.startsAt ?? 0,
    location: data?.location ?? "",
    meetingLink: data?.meetingLink ?? "",
    createdBy: data?.createdBy ?? "",
    createdAt: data?.createdAt ?? 0,
    rsvps: data?.rsvps ?? {},
  };
}

export function subscribeSessions(
  communityId: string,
  cb: (list: StudySession[]) => void
): Unsubscribe {
  return onValue(
    ref(db, `sessions/${communityId}`),
    (snap) => {
      const data = snap.val() ?? {};
      const list = Object.entries(data).map(([id, s]) => toSession(communityId, id, s));
      list.sort((a, b) => a.startsAt - b.startsAt);
      cb(list);
    },
    // Non-members of a private community are not allowed to read its sessions.
    () => cb([])
  );
}

export async function createSession(
  communityId: string,
  uid: string,
  input: {
    title: string;
    description: string;
    startsAt: number;
    location: string;
    meetingLink: string;
  },
  notify?: { communityName: string; memberIds: string[] }
) {
  const newRef = push(ref(db, `sessions/${communityId}`));
  await set(newRef, {
    ...input,
    createdBy: uid,
    createdAt: Date.now(),
    // the organizer is attending by default
    rsvps: { [uid]: "going" },
  });

  if (notify) {
    const recipients = notify.memberIds.filter((id) => id !== uid);
    await notifyUsers(recipients, {
      type: "session",
      title: `New study session · ${notify.communityName}`,
      body: input.title,
      communityId,
      communityName: notify.communityName,
    });
  }
}

export async function setRsvp(
  communityId: string,
  sessionId: string,
  uid: string,
  status: RsvpStatus | null
) {
  const r = ref(db, `sessions/${communityId}/${sessionId}/rsvps/${uid}`);
  if (status) await set(r, status);
  else await remove(r);
}

export async function deleteSession(communityId: string, sessionId: string) {
  await remove(ref(db, `sessions/${communityId}/${sessionId}`));
}

export function rsvpCounts(session: StudySession) {
  const counts = { going: 0, maybe: 0, not_going: 0 };
  Object.values(session.rsvps ?? {}).forEach((s) => {
    if (s in counts) counts[s] += 1;
  });
  return counts;
}

/** A session counts as "upcoming" until 2 hours after its start time. */
export const isUpcoming = (s: StudySession) => s.startsAt >= Date.now() - 2 * 60 * 60 * 1000;
