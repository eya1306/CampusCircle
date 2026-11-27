import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, ComponentRef, forwardRef, useState } from "react";
import { StyleSheet, Text, TextInput, TextInputProps, TouchableOpacity, View } from "react-native";
import { COLORS } from "@/constants/COLOR";

type Props = TextInputProps & {
  label?: string;
  icon?: ComponentProps<typeof Ionicons>["name"];
  hint?: string;
  password?: boolean;
};

const FormField = forwardRef<ComponentRef<typeof TextInput>, Props>(function FormField(
  { label, icon, hint, password, multiline, style, ...inputProps },
  ref
) {
  const [hidden, setHidden] = useState(true);
  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.inputRow, multiline && styles.multilineRow]}>
        {icon && (
          <Ionicons
            name={icon}
            size={20}
            color={COLORS.primary}
            style={[styles.icon, multiline && { marginTop: 12 }]}
          />
        )}
        <TextInput
          ref={ref}
          placeholderTextColor={COLORS.textMuted}
          secureTextEntry={password && hidden}
          multiline={multiline}
          style={[styles.input, multiline && styles.multilineInput, style]}
          {...inputProps}
        />
        {password && (
          <TouchableOpacity onPress={() => setHidden(!hidden)} hitSlop={10}>
            <Ionicons name={hidden ? "eye-off-outline" : "eye-outline"} size={20} color={COLORS.textMuted} />
          </TouchableOpacity>
        )}
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
});

export default FormField;

const styles = StyleSheet.create({
  wrapper: { marginBottom: 14 },
  label: { fontSize: 14, fontWeight: "600", color: COLORS.text, marginBottom: 6 },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
  },
  multilineRow: { alignItems: "flex-start" },
  icon: { marginRight: 10 },
  input: { flex: 1, height: 48, color: COLORS.text, fontSize: 16 },
  multilineInput: { height: 110, paddingTop: 12, textAlignVertical: "top" },
  hint: { fontSize: 12, color: COLORS.textMuted, marginTop: 4 },
});
