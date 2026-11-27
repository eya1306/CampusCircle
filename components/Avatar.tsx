import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import { COLORS } from "@/constants/COLOR";
import { getInitials } from "@/utils/format";

type Props = {
  name?: string;
  uri?: string;
  size?: number;
  color?: string;
  online?: boolean;
};

export default function Avatar({ name, uri, size = 48, color = COLORS.primary, online }: Props) {
  const radius = size / 2;
  return (
    <View style={{ width: size, height: size }}>
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size, borderRadius: radius }} />
      ) : (
        <View
          style={[styles.fallback, { width: size, height: size, borderRadius: radius, backgroundColor: color }]}
        >
          <Text style={[styles.initials, { fontSize: size * 0.38 }]}>{getInitials(name)}</Text>
        </View>
      )}
      {online && (
        <View
          style={[
            styles.dot,
            { width: size * 0.28, height: size * 0.28, borderRadius: size * 0.14 },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: { justifyContent: "center", alignItems: "center" },
  initials: { color: COLORS.white, fontWeight: "700" },
  dot: {
    position: "absolute",
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.success,
    borderWidth: 2,
    borderColor: COLORS.white,
  },
});
