import { useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { COLORS } from "@/constants/COLOR";

const GROUPS = [
  {
    key: "smileys",
    icon: "😊",
    emojis: [
      "😀", "😄", "😁", "😂", "🤣", "😊", "😇", "😉",
      "😍", "🥰", "😘", "😎", "🤩", "🥳", "🤔", "🤗",
      "😅", "😌", "😴", "🤯", "😱", "😢", "😭", "🙏",
    ],
  },
  {
    key: "campus",
    icon: "🎓",
    emojis: [
      "🎓", "📚", "📖", "📝", "💻", "🖥️", "📱", "🧠",
      "🔬", "🧪", "📐", "📊", "📅", "⏰", "📌", "📎",
      "🗂️", "💡", "✅", "❌", "⭐", "🔥", "🚀", "🏆",
    ],
  },
  {
    key: "gestures",
    icon: "👍",
    emojis: [
      "👍", "👎", "👏", "🙌", "🤝", "✌️", "🤞", "👌",
      "💪", "👋", "🫶", "❤️", "🧡", "💛", "💚", "💙",
      "💜", "💯", "✨", "🎉", "🎊", "☕", "🍕", "🎵",
    ],
  },
];

type Props = {
  onSelect: (emoji: string) => void;
};

export default function EmojiPicker({ onSelect }: Props) {
  const [groupKey, setGroupKey] = useState(GROUPS[0].key);
  const current = GROUPS.find((g) => g.key === groupKey) ?? GROUPS[0];

  return (
    <View style={styles.container}>
      <View style={styles.tabs}>
        {GROUPS.map((g) => (
          <TouchableOpacity
            key={g.key}
            style={[styles.tab, g.key === groupKey && styles.tabActive]}
            onPress={() => setGroupKey(g.key)}
          >
            <Text style={styles.tabIcon}>{g.icon}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.grid} keyboardShouldPersistTaps="always">
        {current.emojis.map((emoji) => (
          <TouchableOpacity
            key={emoji}
            style={styles.cell}
            activeOpacity={0.7}
            onPress={() => onSelect(emoji)}
          >
            <Text style={styles.emoji}>{emoji}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    maxHeight: 220,
  },
  tabs: {
    flexDirection: "row",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 6,
  },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
  },
  tabActive: {
    backgroundColor: COLORS.primaryLight,
  },
  tabIcon: { fontSize: 18 },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    padding: 8,
  },
  cell: {
    width: "12.5%",
    aspectRatio: 1,
    maxHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
  },
  emoji: { fontSize: 24 },
});
