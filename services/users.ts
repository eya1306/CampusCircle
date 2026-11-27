import {
  onDisconnect,
  onValue,
  ref,
  set,
  Unsubscribe,
  update,
} from "firebase/database";
import { db } from "@/firebaseConfig";
import { UserProfile } from "@/types/models";

function toProfile(id: string, data: any): UserProfile {
  return {
    id,
    name: data?.name ?? "",
    email: data?.email ?? "",
    university: data?.university ?? "",
    major: data?.major ?? "",
    year: data?.year ?? "",
    bio: data?.bio ?? "",
    interests: Array.isArray(data?.interests) ? data.interests : [],
    courses: Array.isArray(data?.courses) ? data.courses : [],
    availability: data?.availability ?? "",
    profileImage: data?.profileImage ?? "",
    isActive: !!data?.isActive,
    createdAt: data?.createdAt,
  };
}

export function subscribeUser(
  uid: string,
  cb: (u: UserProfile | null) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  return onValue(
    ref(db, `users/${uid}`),
    (snap) => {
      cb(snap.exists() ? toProfile(uid, snap.val()) : null);
    },
    (err) => {
      console.log("SUBSCRIBE USER ERROR", err);
      onError?.(err);
    }
  );
}

export function subscribeUsers(
  cb: (users: UserProfile[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  return onValue(
    ref(db, "users"),
    (snap) => {
      const data = snap.val() ?? {};
      const list = Object.entries(data)
        .map(([id, u]) => toProfile(id, u))
        // ignore incomplete records (e.g. presence-only nodes)
        .filter((u) => !!u.name);
      list.sort((a, b) => a.name.localeCompare(b.name));
      cb(list);
    },
    (err) => {
      console.log("SUBSCRIBE USERS ERROR", err);
      onError?.(err);
    }
  );
}

export async function createUserProfile(
  uid: string,
  data: Omit<UserProfile, "id" | "isActive" | "createdAt">
) {
  await update(ref(db, `users/${uid}`), {
    ...data,
    isActive: true,
    createdAt: Date.now(),
  });
}

export async function updateUserProfile(uid: string, data: Partial<Omit<UserProfile, "id">>) {
  await update(ref(db, `users/${uid}`), data);
}

/**
 * Marks the user as online while the app is connected, and offline
 * automatically when the connection drops. Returns a cleanup function.
 */
export function startPresence(uid: string): () => void {
  const statusRef = ref(db, `users/${uid}/isActive`);
  const unsub = onValue(ref(db, ".info/connected"), (snap) => {
    if (snap.val() !== true) return;
    onDisconnect(statusRef)
      .set(false)
      .then(() => set(statusRef, true))
      .catch(() => {});
  });
  return unsub;
}

/** Call before signing out / deleting the account. */
export async function goOffline(uid: string) {
  const statusRef = ref(db, `users/${uid}/isActive`);
  await onDisconnect(statusRef).cancel().catch(() => {});
  await set(statusRef, false).catch(() => {});
}
