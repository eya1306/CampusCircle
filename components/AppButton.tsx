import { Ionicons } from "@expo/vector-icons";
import { ComponentProps } from "react";
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  ViewStyle,
} from "react-native";
import { COLORS } from "@/constants/COLOR";

type Variant = "primary" | "outline" | "danger" | "ghost";

type Props = {
  title: string;
  onPress: () => void;
  variant?: Variant;
  icon?: ComponentProps<typeof Ionicons>["name"];
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
};

export default function AppButton({
  title,
  onPress,
  variant = "primary",
  icon,
  loading,
  disabled,
  small,
  style,
}: Props) {
  const v = VARIANTS[variant];
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      style={[
        styles.button,
        small && styles.small,
        { backgroundColor: v.bg, borderColor: v.border },
        (disabled || loading) && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.text} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={small ? 16 : 20} color={v.text} style={styles.icon} />}
          <Text style={[styles.text, small && styles.smallText, { color: v.text }]}>{title}</Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const VARIANTS: Record<Variant, { bg: string; border: string; text: string }> = {
  primary: { bg: COLORS.primary, border: COLORS.primary, text: COLORS.white },
  outline: { bg: COLORS.white, border: COLORS.primary, text: COLORS.primary },
  danger: { bg: COLORS.white, border: COLORS.danger, text: COLORS.danger },
  ghost: { bg: COLORS.primaryLight, border: COLORS.primaryLight, text: COLORS.primary },
};

const styles = StyleSheet.create({
  button: {
    height: 50,
    borderRadius: 12,
    borderWidth: 1.5,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  small: { height: 38, borderRadius: 10, paddingHorizontal: 12 },
  disabled: { opacity: 0.55 },
  icon: { marginRight: 8 },
  text: { fontSize: 16, fontWeight: "700" },
  smallText: { fontSize: 14 },
});
