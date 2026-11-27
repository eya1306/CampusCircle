import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { COLORS } from "@/constants/COLOR";

type Props = {
  message?: string | null;
};

export default function ErrorBanner({ message }: Props) {
  if (!message) return null;
  return (
    <View style={styles.banner}>
      <Ionicons name="alert-circle" size={18} color={COLORS.danger} style={styles.icon} />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#FEF2F2",
    borderColor: "#FECACA",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  icon: { marginRight: 8, marginTop: 1 },
  text: { flex: 1, fontSize: 13, color: "#991B1B", lineHeight: 18 },
});
