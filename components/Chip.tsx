import { Ionicons } from "@expo/vector-icons";
import { ComponentProps } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { COLORS } from "@/constants/COLOR";

type Props = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: ComponentProps<typeof Ionicons>["name"];
  color?: string;
};

/** Pill used for filters, tags (interests, courses) and badges. */
export default function Chip({ label, selected, onPress, icon, color = COLORS.primary }: Props) {
  const content = (
    <View
      style={[
        styles.chip,
        { borderColor: selected ? color : COLORS.border },
        selected && { backgroundColor: color },
      ]}
    >
      {icon && (
        <Ionicons name={icon} size={14} color={selected ? COLORS.white : color} style={{ marginRight: 4 }} />
      )}
      <Text style={[styles.text, { color: selected ? COLORS.white : COLORS.text }]}>{label}</Text>
    </View>
  );
  if (!onPress) return content;
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8}>
      {content}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    backgroundColor: COLORS.white,
    marginRight: 8,
    marginBottom: 8,
  },
  text: { fontSize: 13, fontWeight: "600" },
});
