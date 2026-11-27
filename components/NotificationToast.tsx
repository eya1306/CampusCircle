import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS, SHADOW } from "@/constants/COLOR";
import {
  markNotificationRead,
  presentLocalNotification,
  subscribeNotifications,
} from "@/services/notifications";
import { AppNotification } from "@/types/models";
import { tapLight } from "@/utils/haptics";

type Props = {
  uid: string;
  onPressNotification: (n: AppNotification) => void;
};

/**
 * Listens for newly arriving notifications while the student is signed in,
 * displays a sleek in-app toast banner, and triggers a local/browser notification.
 */
export default function NotificationToast({ uid, onPressNotification }: Props) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<AppNotification | null>(null);
  const mountedAtRef = useRef(Date.now());
  const seenRef = useRef<Set<string>>(new Set());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    mountedAtRef.current = Date.now();
    seenRef.current = new Set();
    if (!uid) return;

    return subscribeNotifications(uid, (list) => {
      const newest = list.find(
        (n) => !n.read && n.createdAt > mountedAtRef.current && !seenRef.current.has(n.id)
      );
      if (!newest) return;

      seenRef.current.add(newest.id);
      setToast(newest);
      tapLight();
      presentLocalNotification(newest.title, newest.body, {
        type: newest.type,
        communityId: newest.communityId,
        senderId: newest.senderId,
      });

      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setToast(null), 4500);
    });
  }, [uid]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (!toast) return null;

  const iconName =
    toast.type === "join_request"
      ? "person-add"
      : toast.type === "session"
        ? "calendar"
        : toast.type === "join_approved"
          ? "checkmark-circle"
          : toast.type === "join_declined" || toast.type === "member_removed"
            ? "alert-circle"
            : "chatbubble-ellipses";

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { top: insets.top + 8 }]}>
      <TouchableOpacity
        activeOpacity={0.92}
        style={styles.toast}
        onPress={() => {
          const current = toast;
          setToast(null);
          markNotificationRead(uid, current.id);
          onPressNotification(current);
        }}
      >
        <View style={styles.iconWrap}>
          <Ionicons name={iconName} size={20} color={COLORS.white} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>
            {toast.title}
          </Text>
          <Text style={styles.body} numberOfLines={2}>
            {toast.body}
          </Text>
        </View>
        <TouchableOpacity onPress={() => setToast(null)} hitSlop={10}>
          <Ionicons name="close" size={18} color={COLORS.textMuted} />
        </TouchableOpacity>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 14,
    right: 14,
    zIndex: 1000,
    alignItems: "center",
  },
  toast: {
    width: "100%",
    maxWidth: 520,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW,
    elevation: 8,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  title: { fontSize: 14, fontWeight: "800", color: COLORS.text },
  body: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
});
