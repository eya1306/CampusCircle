import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import {
  get,
  limitToLast,
  onValue,
  orderByChild,
  push,
  query,
  ref,
  remove,
  set,
  Unsubscribe,
  update,
} from "firebase/database";
import { Platform } from "react-native";
import { db } from "@/firebaseConfig";
import { AppNotification } from "@/types/models";

// Show alerts, badges and sounds even when the app is in the foreground.
if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
}

/**
 * Requests notification permission, configures the Android channel, and saves
 * the device's Expo Push Token under `users/{uid}/pushToken` when available.
 */
export async function registerForPushNotifications(uid: string): Promise<string | null> {
  if (!uid) return null;

  if (Platform.OS === "web") {
    try {
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
        await Notification.requestPermission();
      }
    } catch {
      // Ignore browser permission errors
    }
    return null;
  }

  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "CampusCircle",
        importance: 5, // AndroidImportance.MAX
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#4F46E5",
      });
    }

    const existing = await Notifications.getPermissionsAsync();
    let granted = existing.granted;
    if (!granted) {
      const requested = await Notifications.requestPermissionsAsync();
      granted = requested.granted;
    }
    if (!granted) return null;

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const tokenRes = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    const token = tokenRes.data;
    if (token) {
      await update(ref(db, `users/${uid}`), { pushToken: token }).catch(() => {});
    }
    return token;
  } catch (e) {
    // Emulators / Expo Go without EAS projectId may not issue a remote push token;
    // local and in-app notifications still work.
    console.log("PUSH TOKEN REGISTRATION SKIPPED:", e);
    return null;
  }
}

/** Displays a native local notification (or browser Notification on web). */
export async function presentLocalNotification(
  title: string,
  body: string,
  data?: Record<string, any>
) {
  try {
    if (Platform.OS === "web") {
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        new Notification(title, { body });
      }
      return;
    }
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data, sound: "default" },
      trigger: null,
    });
  } catch {
    // Non-fatal
  }
}

async function sendExpoPush(
  tokens: string[],
  title: string,
  body: string,
  data?: Record<string, any>
) {
  const valid = tokens.filter((t) => typeof t === "string" && t.startsWith("ExponentPushToken["));
  if (valid.length === 0) return;

  const messages = valid.map((to) => ({
    to,
    sound: "default",
    title,
    body,
    data,
    channelId: "default",
  }));

  try {
    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(messages),
    });
  } catch {
    // Remote push is best-effort (web CORS or offline may skip it; RTDB notification still delivers)
  }
}

/**
 * Writes an in-app notification for each recipient in RTDB and dispatches
 * a remote Expo Push Notification to any recipient who registered a push token.
 */
export async function notifyUsers(
  recipientIds: string[],
  payload: Omit<AppNotification, "id" | "read" | "createdAt">
) {
  const uniqueIds = Array.from(new Set(recipientIds.filter(Boolean)));
  if (uniqueIds.length === 0) return;

  const now = Date.now();
  const updates: Record<string, any> = {};

  uniqueIds.forEach((recipientId) => {
    const key = push(ref(db, `notifications/${recipientId}`)).key as string;
    updates[`notifications/${recipientId}/${key}`] = {
      ...payload,
      read: false,
      createdAt: now,
    };
  });

  await update(ref(db), updates).catch((e) => console.log("NOTIFY WRITE ERROR", e));

  // Best-effort remote push to recipients' Expo Push Tokens.
  try {
    const tokenSnaps = await Promise.all(
      uniqueIds.map((id) => get(ref(db, `users/${id}/pushToken`)).catch(() => null))
    );
    const tokens = tokenSnaps
      .map((s) => (s?.exists() ? String(s.val()) : ""))
      .filter(Boolean);
    if (tokens.length > 0) {
      await sendExpoPush(tokens, payload.title, payload.body, {
        type: payload.type,
        communityId: payload.communityId,
        senderId: payload.senderId,
        senderName: payload.senderName,
      });
    }
  } catch {
    // Non-fatal
  }
}

export function subscribeNotifications(
  uid: string,
  cb: (list: AppNotification[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const q = query(
    ref(db, `notifications/${uid}`),
    orderByChild("createdAt"),
    limitToLast(50)
  );
  return onValue(
    q,
    (snap) => {
      const list: AppNotification[] = [];
      snap.forEach((child) => {
        const n = child.val();
        list.push({
          id: child.key as string,
          type: n.type ?? "message",
          title: n.title ?? "CampusCircle",
          body: n.body ?? "",
          read: !!n.read,
          createdAt: n.createdAt ?? 0,
          communityId: n.communityId,
          communityName: n.communityName,
          senderId: n.senderId,
          senderName: n.senderName,
          requesterId: n.requesterId,
        });
      });
      list.reverse(); // newest first
      cb(list);
    },
    (err) => {
      console.log("SUBSCRIBE NOTIFICATIONS ERROR", err);
      onError?.(err);
    }
  );
}

export async function markNotificationRead(uid: string, notifId: string) {
  await set(ref(db, `notifications/${uid}/${notifId}/read`), true).catch(() => {});
}

export async function markAllNotificationsRead(uid: string, notifs: AppNotification[]) {
  const updates: Record<string, boolean> = {};
  notifs.forEach((n) => {
    if (!n.read) updates[`notifications/${uid}/${n.id}/read`] = true;
  });
  if (Object.keys(updates).length > 0) {
    await update(ref(db), updates).catch(() => {});
  }
}

export async function deleteNotification(uid: string, notifId: string) {
  await remove(ref(db, `notifications/${uid}/${notifId}`)).catch(() => {});
}
