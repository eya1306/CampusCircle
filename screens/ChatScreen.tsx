import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import EmojiPicker from "@/components/EmojiPicker";
import EmptyState from "@/components/EmptyState";
import ErrorBanner from "@/components/ErrorBanner";
import ScreenHeader from "@/components/ScreenHeader";
import { COLORS } from "@/constants/COLOR";
import { auth } from "@/firebaseConfig";
import { useCommunity, useUid, useUserProfile } from "@/hooks/use-data";
import { ScreenProps } from "@/navigation/types";
import {
  communityUnreadKey,
  directUnreadKey,
  getDirectChatId,
  markConversationRead,
  MessageAttachment,
  sendCommunityMessage,
  sendDirectMessage,
  setTyping,
  subscribeCommunityMessages,
  subscribeDirectMessages,
  subscribeTyping,
} from "@/services/chat";
import { isMember, memberCount } from "@/services/communities";
import { ChatMessage } from "@/types/models";
import { showAlert } from "@/utils/dialog";
import {
  formatFileSize,
  MAX_ATTACHMENT_BYTES,
  MAX_DATA_URI_LENGTH,
  openAttachment,
  readAssetAsDataUri,
} from "@/utils/files";
import { formatMessageTime, friendlyDatabaseError } from "@/utils/format";
import { notifySuccess, tapLight } from "@/utils/haptics";

/**
 * Messaging screen used for both community discussions (group) and
 * one-to-one conversations between classmates.
 * Supports text, emojis, images (with full-screen preview), and any file type.
 */
export default function ChatScreen({ route, navigation }: ScreenProps<"Chat">) {
  const params = route.params;
  const isDirect = params.mode === "direct";
  const communityId = params.mode === "community" ? params.communityId : undefined;
  const otherUserId = params.mode === "direct" ? params.otherUserId : undefined;

  const uid = useUid();
  const insets = useSafeAreaInsets();
  const { profile: me } = useUserProfile(uid);
  const { profile: other } = useUserProfile(otherUserId);
  const { community } = useCommunity(communityId);

  const chatId = otherUserId ? getDirectChatId(uid, otherUserId) : (communityId as string);
  const unreadKey = isDirect ? directUnreadKey(chatId) : communityUnreadKey(chatId);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [otherTyping, setOtherTyping] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [previewImage, setPreviewImage] = useState<{ url: string; name: string } | null>(null);
  const typingRef = useRef(false);

  // Mark conversation as read when opened and whenever new messages arrive while open.
  useEffect(() => {
    if (!uid || !unreadKey) return;
    markConversationRead(uid, unreadKey);
  }, [uid, unreadKey, messages.length]);

  useEffect(
    () => (isDirect ? subscribeDirectMessages(chatId, setMessages) : subscribeCommunityMessages(chatId, setMessages)),
    [chatId, isDirect]
  );

  useEffect(() => {
    if (!otherUserId) return;
    const unsub = subscribeTyping(chatId, otherUserId, setOtherTyping);
    return () => {
      unsub();
      if (typingRef.current) setTyping(chatId, uid, false);
    };
  }, [chatId, otherUserId, uid]);

  const myName = me?.name || auth.currentUser?.displayName || "Student";
  // A student removed from a community can no longer post in it.
  const canSend = isDirect || !community || isMember(community, uid);

  const handleChange = (value: string) => {
    setSendError(null);
    setText(value);
    if (!isDirect) return;
    const typing = value.trim().length > 0;
    if (typing !== typingRef.current) {
      typingRef.current = typing;
      setTyping(chatId, uid, typing);
    }
  };

  const dispatchMessage = async (caption: string, attachment?: MessageAttachment) => {
    if (params.mode === "direct") {
      await sendDirectMessage(
        { id: uid, name: myName },
        { id: params.otherUserId, name: other?.name || params.otherUserName },
        caption,
        attachment
      );
      typingRef.current = false;
    } else {
      await sendCommunityMessage(
        {
          id: params.communityId,
          name: community?.name || params.title,
          memberIds: Object.keys(community?.members ?? {}),
        },
        { id: uid, name: myName },
        caption,
        attachment
      );
    }
  };

  const send = async () => {
    const value = text.trim();
    if (!value || sending) return;
    setSending(true);
    setSendError(null);
    setShowEmoji(false);
    setText("");
    tapLight();
    try {
      await dispatchMessage(value);
    } catch (e) {
      console.log("SEND ERROR", e);
      setText(value);
      const msg = friendlyDatabaseError(e, "Your message could not be sent.");
      setSendError(msg);
      showAlert("Error", msg);
    } finally {
      setSending(false);
    }
  };

  const pickImage = async () => {
    if (sending) return;
    setSendError(null);
    setShowEmoji(false);
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        showAlert("Permission required", "Allow photo library access to send images.");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.4,
        base64: true,
      });
      if (result.canceled || !result.assets[0]) return;

      const asset = result.assets[0];
      const mime = asset.mimeType || "image/jpeg";
      const fileName = asset.fileName || `photo_${Date.now()}.jpg`;
      const dataUri = asset.base64
        ? `data:${mime};base64,${asset.base64}`
        : await readAssetAsDataUri({ uri: asset.uri, mimeType: mime });

      if (dataUri.length > MAX_DATA_URI_LENGTH) {
        showAlert("Image too large", "Please choose a smaller image (under 4 MB).");
        return;
      }

      setSending(true);
      const caption = text.trim();
      setText("");
      await dispatchMessage(caption, {
        type: "image",
        fileUrl: dataUri,
        fileName,
        mimeType: mime,
        fileSize: asset.fileSize,
      });
      notifySuccess();
    } catch (e) {
      console.log("IMAGE SEND ERROR", e);
      const msg = friendlyDatabaseError(e, "Could not send image.");
      setSendError(msg);
      showAlert("Error", msg);
    } finally {
      setSending(false);
    }
  };

  const pickFile = async () => {
    if (sending) return;
    setSendError(null);
    setShowEmoji(false);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets[0]) return;

      const asset = result.assets[0];
      if (asset.size && asset.size > MAX_ATTACHMENT_BYTES) {
        showAlert("File too large", "Please choose a file smaller than 4 MB.");
        return;
      }

      setSending(true);
      const dataUri = await readAssetAsDataUri({
        uri: asset.uri,
        mimeType: asset.mimeType,
        file: (asset as any).file,
      });

      if (dataUri.length > MAX_DATA_URI_LENGTH) {
        showAlert("File too large", "Please choose a file smaller than 4 MB.");
        return;
      }

      const isImg = (asset.mimeType || "").startsWith("image/");
      const caption = text.trim();
      setText("");
      await dispatchMessage(caption, {
        type: isImg ? "image" : "file",
        fileUrl: dataUri,
        fileName: asset.name || "attachment",
        mimeType: asset.mimeType || "application/octet-stream",
        fileSize: asset.size,
      });
      notifySuccess();
    } catch (e) {
      console.log("FILE SEND ERROR", e);
      const msg = friendlyDatabaseError(e, "Could not send file.");
      setSendError(msg);
      showAlert("Error", msg);
    } finally {
      setSending(false);
    }
  };

  const handleOpenFile = async (item: ChatMessage) => {
    if (!item.fileUrl) return;
    try {
      await openAttachment(item.fileUrl, item.fileName || "file", item.mimeType);
    } catch (e) {
      console.log("OPEN FILE ERROR", e);
      showAlert("Error", "Unable to open or download this file.");
    }
  };

  const fileIconFor = (name?: string, mime?: string): any => {
    const lower = `${name ?? ""} ${mime ?? ""}`.toLowerCase();
    if (lower.includes("pdf")) return "document-text";
    if (lower.includes("zip") || lower.includes("rar") || lower.includes("archive")) return "archive";
    if (lower.includes("audio") || lower.includes("mp3") || lower.includes("wav")) return "musical-notes";
    if (lower.includes("video") || lower.includes("mp4")) return "videocam";
    if (lower.includes("sheet") || lower.includes("excel") || lower.includes("csv")) return "grid";
    return "document-attach";
  };

  const title = isDirect
    ? other?.name || (params.mode === "direct" ? params.otherUserName : "")
    : community?.name || (params.mode === "community" ? params.title : "");
  const subtitle = isDirect
    ? otherTyping
      ? "typing…"
      : other?.isActive
        ? "Online"
        : "Offline"
    : community
      ? `${memberCount(community)} members`
      : "Community discussion";

  // Newest first because the list is inverted.
  const data = [...messages].reverse();

  return (
    <View style={styles.container}>
      <ScreenHeader
        title={title}
        subtitle={subtitle}
        onBack={() => navigation.goBack()}
        right={
          <TouchableOpacity
            hitSlop={10}
            onPress={() =>
              otherUserId
                ? navigation.navigate("StudentProfile", { userId: otherUserId })
                : communityId && navigation.navigate("CommunityDetails", { communityId })
            }
          >
            <Ionicons name="information-circle-outline" size={26} color={COLORS.white} />
          </TouchableOpacity>
        }
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {sendError ? (
          <View style={{ paddingHorizontal: 12, paddingTop: 10 }}>
            <ErrorBanner message={sendError} />
          </View>
        ) : null}

        <FlatList
          data={data}
          inverted
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item, index }) => {
            const isMe = item.sender === uid;
            const previous = data[index + 1]; // chronologically previous message
            const showName = !isDirect && !isMe && previous?.sender !== item.sender;
            const isImage = item.type === "image" && !!item.fileUrl;
            const isFile = item.type === "file" && !!item.fileUrl;
            const showCaption =
              (!isImage && !isFile) ||
              (isImage && item.text && item.text !== "📷 Photo") ||
              (isFile && item.text && !item.text.startsWith("📎 "));

            return (
              <View style={[styles.bubble, isMe ? styles.mine : styles.theirs]}>
                {showName && <Text style={styles.sender}>{item.senderName}</Text>}

                {isImage && (
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() =>
                      setPreviewImage({
                        url: item.fileUrl!,
                        name: item.fileName || "photo.jpg",
                      })
                    }
                  >
                    <Image
                      source={{ uri: item.fileUrl }}
                      style={styles.messageImage}
                      contentFit="cover"
                    />
                  </TouchableOpacity>
                )}

                {isFile && (
                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={[styles.fileCard, isMe ? styles.fileCardMine : styles.fileCardTheirs]}
                    onPress={() => handleOpenFile(item)}
                  >
                    <View style={[styles.fileIconWrap, isMe && { backgroundColor: "rgba(255,255,255,0.2)" }]}>
                      <Ionicons
                        name={fileIconFor(item.fileName, item.mimeType)}
                        size={22}
                        color={isMe ? COLORS.white : COLORS.primary}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[styles.fileName, isMe && { color: COLORS.white }]}
                        numberOfLines={2}
                      >
                        {item.fileName || "Attachment"}
                      </Text>
                      <Text style={[styles.fileMeta, isMe && { color: "#E0E7FF" }]}>
                        {[formatFileSize(item.fileSize), "Tap to download"].filter(Boolean).join(" · ")}
                      </Text>
                    </View>
                    <Ionicons
                      name="download-outline"
                      size={20}
                      color={isMe ? COLORS.white : COLORS.primary}
                      style={{ marginLeft: 8 }}
                    />
                  </TouchableOpacity>
                )}

                {showCaption && (
                  <Text style={[styles.text, (isImage || isFile) && { marginTop: 6 }, isMe && { color: COLORS.white }]}>
                    {item.text}
                  </Text>
                )}

                <Text style={[styles.time, isMe && { color: "#C7D2FE" }]}>
                  {formatMessageTime(item.createdAt)}
                </Text>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={{ transform: [{ scaleY: -1 }] }}>
              <EmptyState
                icon="chatbubbles-outline"
                title="No messages yet"
                subtitle={isDirect ? "Say hello 👋" : "Start the discussion with your group."}
              />
            </View>
          }
        />

        {showEmoji && canSend && (
          <EmojiPicker
            onSelect={(emoji) => {
              tapLight();
              handleChange(text + emoji);
            }}
          />
        )}

        {canSend ? (
          <View style={[styles.inputRow, { paddingBottom: Math.max(insets.bottom, 10) }]}>
            <TouchableOpacity
              style={[styles.toolBtn, showEmoji && styles.toolBtnActive]}
              onPress={() => setShowEmoji((v) => !v)}
              disabled={sending}
              hitSlop={6}
            >
              <Ionicons
                name={showEmoji ? "happy" : "happy-outline"}
                size={24}
                color={COLORS.primary}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.toolBtn}
              onPress={pickFile}
              disabled={sending}
              hitSlop={6}
            >
              <Ionicons name="attach" size={24} color={COLORS.primary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.toolBtn}
              onPress={pickImage}
              disabled={sending}
              hitSlop={6}
            >
              <Ionicons name="image-outline" size={23} color={COLORS.primary} />
            </TouchableOpacity>

            <TextInput
              style={styles.input}
              placeholder="Write a message…"
              placeholderTextColor={COLORS.textMuted}
              value={text}
              onChangeText={handleChange}
              onFocus={() => setShowEmoji(false)}
              multiline
              maxLength={2000}
            />

            <TouchableOpacity
              style={[styles.send, (!text.trim() || sending) && { opacity: 0.5 }]}
              onPress={send}
              disabled={!text.trim() || sending}
            >
              {sending ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Ionicons name="send" size={20} color={COLORS.white} />
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={[styles.inputRow, { paddingBottom: Math.max(insets.bottom, 10) }]}>
            <Text style={styles.readonly}>You are no longer a member of this community.</Text>
          </View>
        )}
      </KeyboardAvoidingView>

      {/* Full-screen image preview */}
      <Modal
        visible={!!previewImage}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewImage(null)}
      >
        <View style={styles.previewOverlay}>
          <View style={[styles.previewHeader, { paddingTop: insets.top + 12 }]}>
            <TouchableOpacity
              style={styles.previewBtn}
              onPress={() =>
                previewImage && openAttachment(previewImage.url, previewImage.name, "image/jpeg")
              }
            >
              <Ionicons name="download-outline" size={22} color={COLORS.white} />
              <Text style={styles.previewBtnText}>Save</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.previewBtn} onPress={() => setPreviewImage(null)}>
              <Ionicons name="close" size={26} color={COLORS.white} />
            </TouchableOpacity>
          </View>
          {previewImage && (
            <Image
              source={{ uri: previewImage.url }}
              style={styles.previewImg}
              contentFit="contain"
            />
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  list: { padding: 12, flexGrow: 1 },
  bubble: { maxWidth: "80%", borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, marginVertical: 3 },
  mine: { alignSelf: "flex-end", backgroundColor: COLORS.primary, borderBottomRightRadius: 4 },
  theirs: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.bubbleOther,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sender: { fontSize: 12, fontWeight: "700", color: COLORS.primary, marginBottom: 4 },
  messageImage: { width: 220, height: 180, borderRadius: 12, backgroundColor: COLORS.border },
  fileCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    padding: 10,
    minWidth: 200,
  },
  fileCardMine: { backgroundColor: "rgba(255,255,255,0.16)" },
  fileCardTheirs: { backgroundColor: COLORS.background },
  fileIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.primaryLight,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  fileName: { fontSize: 14, fontWeight: "700", color: COLORS.text },
  fileMeta: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  text: { fontSize: 15, color: COLORS.text, lineHeight: 20 },
  time: { fontSize: 10, color: COLORS.textMuted, alignSelf: "flex-end", marginTop: 4 },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 8,
    paddingTop: 10,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  toolBtn: {
    width: 38,
    height: 42,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  toolBtnActive: {
    backgroundColor: COLORS.primaryLight,
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 120,
    backgroundColor: COLORS.background,
    borderRadius: 21,
    paddingHorizontal: 14,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 15,
    color: COLORS.text,
    marginHorizontal: 4,
  },
  send: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.primary,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 4,
  },
  readonly: { flex: 1, textAlign: "center", color: COLORS.textMuted, paddingVertical: 10 },
  previewOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.92)",
    justifyContent: "center",
  },
  previewHeader: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  previewBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    padding: 8,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  previewBtnText: { color: COLORS.white, fontWeight: "700", fontSize: 14 },
  previewImg: { width: "100%", height: "80%" },
});
