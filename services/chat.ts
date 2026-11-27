import {
  increment,
  limitToLast,
  onValue,
  orderByChild,
  push,
  query,
  ref,
  set,
  Unsubscribe,
  update,
} from "firebase/database";
import { db } from "@/firebaseConfig";
import { notifyUsers } from "@/services/notifications";
import { ChatMessage, DirectChatSummary, LastMessage } from "@/types/models";

const MESSAGE_LIMIT = 200;

export interface MessageAttachment {
  type: "image" | "file";
  fileUrl: string;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
}

function toMessages(snap: any): ChatMessage[] {
  const list: ChatMessage[] = [];
  snap.forEach((child: any) => {
    const m = child.val();
    list.push({
      id: child.key,
      sender: m.sender,
      senderName: m.senderName ?? "",
      text: m.text ?? "",
      type: m.type ?? "text",
      fileUrl: m.fileUrl,
      fileName: m.fileName,
      mimeType: m.mimeType,
      fileSize: m.fileSize,
      createdAt: m.createdAt ?? 0,
    });
  });
  return list;
}

function buildMessagePayload(
  sender: { id: string; name: string },
  text: string,
  createdAt: number,
  attachment?: MessageAttachment
) {
  const trimmed = text.trim();
  const fallback =
    attachment?.type === "image"
      ? "📷 Photo"
      : attachment?.type === "file"
        ? `📎 ${attachment.fileName || "File"}`
        : "";
  const finalText = trimmed || fallback;

  const payload: Record<string, any> = {
    sender: sender.id,
    senderName: sender.name,
    text: finalText,
    type: attachment?.type ?? "text",
    createdAt,
  };

  if (attachment) {
    payload.fileUrl = attachment.fileUrl;
    if (attachment.fileName) payload.fileName = attachment.fileName;
    if (attachment.mimeType) payload.mimeType = attachment.mimeType;
    if (typeof attachment.fileSize === "number") payload.fileSize = attachment.fileSize;
  }

  return { payload, preview: finalText };
}

// ---------- unread counters ----------
export const communityUnreadKey = (communityId: string) => `c_${communityId}`;
export const directUnreadKey = (chatId: string) => `d_${chatId}`;

export function subscribeUnreadCounts(
  uid: string,
  cb: (counts: Record<string, number>) => void
): Unsubscribe {
  return onValue(
    ref(db, `unread/${uid}`),
    (snap) => {
      const raw = snap.val() ?? {};
      const counts: Record<string, number> = {};
      Object.entries(raw).forEach(([k, v]) => {
        if (typeof v === "number" && v > 0) counts[k] = v;
      });
      cb(counts);
    },
    () => cb({})
  );
}

export function markConversationRead(uid: string, key: string) {
  if (!uid || !key) return;
  set(ref(db, `unread/${uid}/${key}`), 0).catch(() => {});
}

// ---------- community discussion ----------
export function subscribeCommunityMessages(
  communityId: string,
  cb: (msgs: ChatMessage[]) => void
): Unsubscribe {
  const q = query(
    ref(db, `messages/${communityId}`),
    orderByChild("createdAt"),
    limitToLast(MESSAGE_LIMIT)
  );
  return onValue(
    q,
    (snap) => cb(toMessages(snap)),
    () => cb([])
  );
}

export async function sendCommunityMessage(
  community: { id: string; name: string; memberIds: string[] },
  sender: { id: string; name: string },
  text: string,
  attachment?: MessageAttachment
) {
  const key = push(ref(db, `messages/${community.id}`)).key as string;
  const createdAt = Date.now();
  const otherMembers = community.memberIds.filter((id) => id !== sender.id);
  const { payload, preview } = buildMessagePayload(sender, text, createdAt, attachment);

  const updates: Record<string, any> = {
    [`messages/${community.id}/${key}`]: payload,
    [`lastMessages/${community.id}`]: {
      text: preview,
      senderId: sender.id,
      senderName: sender.name,
      createdAt,
    },
  };

  otherMembers.forEach((memberId) => {
    updates[`unread/${memberId}/${communityUnreadKey(community.id)}`] = increment(1);
  });

  await update(ref(db), updates);

  await notifyUsers(otherMembers, {
    type: "message",
    title: community.name,
    body: `${sender.name}: ${preview}`,
    communityId: community.id,
    communityName: community.name,
    senderId: sender.id,
    senderName: sender.name,
  });
}

/** Latest message of a community discussion (readable by members only). */
export function subscribeLastMessage(
  communityId: string,
  cb: (msg: LastMessage | null) => void
): Unsubscribe {
  return onValue(
    ref(db, `lastMessages/${communityId}`),
    (snap) => cb(snap.val()),
    () => cb(null)
  );
}

// ---------- direct (1:1) conversations ----------
export const getDirectChatId = (a: string, b: string) => [a, b].sort().join("_");

export function subscribeDirectMessages(
  chatId: string,
  cb: (msgs: ChatMessage[]) => void
): Unsubscribe {
  const q = query(
    ref(db, `directChats/${chatId}/messages`),
    orderByChild("createdAt"),
    limitToLast(MESSAGE_LIMIT)
  );
  return onValue(
    q,
    (snap) => cb(toMessages(snap)),
    () => cb([])
  );
}

export async function sendDirectMessage(
  me: { id: string; name: string },
  other: { id: string; name: string },
  text: string,
  attachment?: MessageAttachment
) {
  const chatId = getDirectChatId(me.id, other.id);
  const key = push(ref(db, `directChats/${chatId}/messages`)).key as string;
  const createdAt = Date.now();
  const { payload, preview } = buildMessagePayload(me, text, createdAt, attachment);

  await update(ref(db), {
    [`directChats/${chatId}/messages/${key}`]: payload,
    [`directChats/${chatId}/typing/${me.id}`]: false,
    [`userChats/${me.id}/${chatId}`]: {
      otherUserId: other.id,
      otherUserName: other.name,
      lastMessage: preview,
      updatedAt: createdAt,
    },
    [`userChats/${other.id}/${chatId}`]: {
      otherUserId: me.id,
      otherUserName: me.name,
      lastMessage: preview,
      updatedAt: createdAt,
    },
    [`unread/${other.id}/${directUnreadKey(chatId)}`]: increment(1),
  });

  await notifyUsers([other.id], {
    type: "message",
    title: me.name,
    body: preview,
    senderId: me.id,
    senderName: me.name,
  });
}

export function subscribeUserChats(
  uid: string,
  cb: (chats: DirectChatSummary[]) => void
): Unsubscribe {
  return onValue(
    ref(db, `userChats/${uid}`),
    (snap) => {
      const data = snap.val() ?? {};
      const list: DirectChatSummary[] = Object.entries(data).map(([chatId, c]: [string, any]) => ({
        chatId,
        otherUserId: c.otherUserId,
        otherUserName: c.otherUserName ?? "Student",
        lastMessage: c.lastMessage ?? "",
        updatedAt: c.updatedAt ?? 0,
      }));
      list.sort((a, b) => b.updatedAt - a.updatedAt);
      cb(list);
    },
    () => cb([])
  );
}

export function setTyping(chatId: string, uid: string, typing: boolean) {
  set(ref(db, `directChats/${chatId}/typing/${uid}`), typing).catch(() => {});
}

export function subscribeTyping(
  chatId: string,
  uid: string,
  cb: (typing: boolean) => void
): Unsubscribe {
  return onValue(
    ref(db, `directChats/${chatId}/typing/${uid}`),
    (snap) => cb(snap.val() === true),
    () => cb(false)
  );
}
