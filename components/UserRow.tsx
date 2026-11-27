import { ReactNode } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { COLORS } from "@/constants/COLOR";
import Avatar from "./Avatar";

type Props = {
  name: string;
  subtitle?: string;
  uri?: string;
  online?: boolean;
  right?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  selected?: boolean;
};

/** A row with avatar, name and subtitle (students, members, conversations). */
export default function UserRow({ name, subtitle, uri, online, right, onPress, onLongPress, selected }: Props) {
  return (
    <TouchableOpacity
      style={[styles.row, selected && styles.selected]}
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={!onPress && !onLongPress}
      activeOpacity={0.8}
    >
      <Avatar name={name} uri={uri} online={online} size={46} />
      <View style={styles.text}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    marginBottom: 8,
  },
  selected: { backgroundColor: COLORS.primaryLight, borderWidth: 1, borderColor: COLORS.primary },
  text: { flex: 1, marginLeft: 12 },
  name: { fontSize: 16, fontWeight: "600", color: COLORS.text },
  subtitle: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
});
