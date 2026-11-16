import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput } from "react-native";
import AuthLayout from "../../src/components/auth/AuthLayout";
import Button from "../../src/components/ui/Button";
import TextField from "../../src/components/ui/TextField";
import { useAuth } from "../../src/store/AuthContext";
import { COLORS, PRIVACY_URL, TERMS_URL } from "../../src/utils/constants";
import { authErrorMessage } from "../../src/utils/errors";

const MIN_PASSWORD = 6;

export default function SignupScreen() {
  const { signUp } = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  const handleSignup = async () => {
    if (displayName.trim().length < 2) {
      setError("Enter your name (at least 2 characters).");
      return;
    }
    if (!email.trim()) {
      setError("Enter your email.");
      return;
    }
    if (password.length < MIN_PASSWORD) {
      setError(`Password must be at least ${MIN_PASSWORD} characters.`);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await signUp(email.trim(), password, displayName.trim());
    } catch (e) {
      setError(authErrorMessage(e));
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Join games, meet players, run tournaments."
      footer={
        <Pressable
          onPress={() => router.replace("/(auth)/login")}
          style={styles.footer}
          hitSlop={8}
        >
          <Text style={styles.footerText}>
            Already have an account? <Text style={styles.link}>Log in</Text>
          </Text>
        </Pressable>
      }
    >
      <TextField
        label="Name"
        placeholder="What should players call you?"
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        maxLength={40}
        value={displayName}
        onChangeText={setDisplayName}
        onSubmitEditing={() => emailRef.current?.focus()}
      />
      <TextField
        ref={emailRef}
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
        placeholder={`At least ${MIN_PASSWORD} characters`}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={handleSignup}
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button title="Sign up" onPress={handleSignup} loading={loading} />
      <Text style={styles.legal}>
        By signing up, you agree to the{" "}
        <Text style={styles.legalLink} onPress={() => WebBrowser.openBrowserAsync(TERMS_URL)}>
          Terms of Use
        </Text>{" "}
        (no tolerance for abusive behavior or objectionable content) and the{" "}
        <Text style={styles.legalLink} onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)}>
          Privacy Policy
        </Text>
        .
      </Text>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  link: { color: COLORS.primary, fontWeight: "600" },
  error: { color: COLORS.danger, fontSize: 14 },
  footer: { marginTop: 24, alignItems: "center" },
  footerText: { fontSize: 14, color: COLORS.textMuted },
  legal: { fontSize: 12, lineHeight: 17, color: COLORS.textMuted, textAlign: "center" },
  legalLink: { color: COLORS.primary, fontWeight: "600" },
});
