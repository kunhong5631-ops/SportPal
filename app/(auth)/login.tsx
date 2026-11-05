import { router } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput } from "react-native";
import AuthLayout from "../../src/components/auth/AuthLayout";
import Button from "../../src/components/ui/Button";
import TextField from "../../src/components/ui/TextField";
import { useAuth } from "../../src/store/AuthContext";
import { COLORS } from "../../src/utils/constants";
import { authErrorMessage } from "../../src/utils/errors";

export default function LoginScreen() {
  const { signIn, resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef<TextInput>(null);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      // The root layout's route guard takes over once the user is signed in
      await signIn(email.trim(), password);
    } catch (e) {
      setError(authErrorMessage(e));
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const address = email.trim();
    if (!address) {
      setNotice(null);
      setError("Enter your email above, then tap “Forgot password?” again.");
      return;
    }
    try {
      await resetPassword(address);
      setError(null);
      setNotice(`If an account exists for ${address}, a reset link is on its way.`);
    } catch (e) {
      setError(authErrorMessage(e));
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to find pickup games near you."
      footer={
        <Pressable
          onPress={() => router.replace("/(auth)/signup")}
          style={styles.footer}
          hitSlop={8}
        >
          <Text style={styles.footerText}>
            New here? <Text style={styles.link}>Create an account</Text>
          </Text>
        </Pressable>
      }
    >
      <TextField
        label="Email"
        placeholder="you@example.com"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="next"
        value={email}
        onChangeText={setEmail}
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        ref={passwordRef}
        label="Password"
        placeholder="Your password"
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={handleLogin}
      />
      <Pressable onPress={handleForgotPassword} hitSlop={8} style={styles.forgot}>
        <Text style={styles.link}>Forgot password?</Text>
      </Pressable>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}

      <Button title="Log in" onPress={handleLogin} loading={loading} />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  forgot: { alignSelf: "flex-end" },
  link: { color: COLORS.primary, fontWeight: "600" },
  error: { color: COLORS.danger, fontSize: 14 },
  notice: { color: COLORS.success, fontSize: 14 },
  footer: { marginTop: 24, alignItems: "center" },
  footerText: { fontSize: 14, color: COLORS.textMuted },
});
