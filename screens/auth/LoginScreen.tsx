import { Ionicons } from "@expo/vector-icons";
import { sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
import { ComponentRef, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppButton from "@/components/AppButton";
import ErrorBanner from "@/components/ErrorBanner";
import FormField from "@/components/FormField";
import { COLORS, SHADOW } from "@/constants/COLOR";
import { auth } from "@/firebaseConfig";
import { ScreenProps } from "@/navigation/types";
import { showAlert } from "@/utils/dialog";
import { friendlyAuthError } from "@/utils/format";

export default function LoginScreen({ navigation }: ScreenProps<"Login">) {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const handleLogin = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError("Please enter both your email and password.");
      return;
    }
    setLoading(true);
    try {
      // RootNavigator switches to the app once Firebase reports the session.
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      const msg = friendlyAuthError(err);
      setError(msg);
      showAlert("Sign in failed", msg);
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setError(null);
    if (!email.trim()) {
      setError("Enter your email address first to reset your password.");
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      showAlert("Check your inbox", "We sent you a link to reset your password.");
    } catch (err) {
      const msg = friendlyAuthError(err);
      setError(msg);
      showAlert("Error", msg);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 40 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brand}>
          <View style={styles.logo}>
            <Ionicons name="school" size={40} color={COLORS.primary} />
          </View>
          <Text style={styles.appName}>CampusCircle</Text>
          <Text style={styles.tagline}>Clubs, study groups and classmates — all in one place.</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>Welcome back</Text>
          <ErrorBanner message={error} />
          <FormField
            label="University email"
            icon="mail-outline"
            placeholder="you@university.edu"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={email}
            onChangeText={(t) => {
              setError(null);
              setEmail(t);
            }}
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
            submitBehavior="submit"
          />
          <FormField
            ref={passwordRef}
            label="Password"
            icon="lock-closed-outline"
            placeholder="Your password"
            password
            autoCapitalize="none"
            value={password}
            onChangeText={(t) => {
              setError(null);
              setPassword(t);
            }}
            returnKeyType="go"
            onSubmitEditing={handleLogin}
          />
          <TouchableOpacity onPress={handleForgotPassword} style={styles.forgot}>
            <Text style={styles.forgotText}>Forgot password?</Text>
          </TouchableOpacity>

          <AppButton title="Sign in" onPress={handleLogin} loading={loading} />

          <TouchableOpacity onPress={() => navigation.navigate("CreateAccount")} style={styles.switch}>
            <Text style={styles.switchText}>
              New to CampusCircle? <Text style={styles.switchBold}>Create an account</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.primary },
  scroll: { flexGrow: 1, padding: 20, justifyContent: "center" },
  brand: { alignItems: "center", marginBottom: 28 },
  logo: {
    width: 76,
    height: 76,
    borderRadius: 22,
    backgroundColor: COLORS.white,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  appName: { color: COLORS.white, fontSize: 30, fontWeight: "800" },
  tagline: { color: "#C7D2FE", fontSize: 14, marginTop: 6, textAlign: "center" },
  card: { backgroundColor: COLORS.background, borderRadius: 24, padding: 22, ...SHADOW },
  title: { fontSize: 22, fontWeight: "800", color: COLORS.text, marginBottom: 18 },
  forgot: { alignSelf: "flex-end", marginBottom: 18, marginTop: -4 },
  forgotText: { color: COLORS.primary, fontWeight: "600" },
  switch: { marginTop: 18, alignItems: "center" },
  switchText: { color: COLORS.textMuted, fontSize: 14 },
  switchBold: { color: COLORS.primary, fontWeight: "700" },
});
