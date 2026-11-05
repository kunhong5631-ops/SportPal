import { Alert } from "react-native";

function errorCode(e: unknown): string {
  return typeof e === "object" && e !== null && "code" in e
    ? String((e as { code: unknown }).code)
    : "";
}

/** Turns Firebase Auth error codes into something a person can act on. */
export function authErrorMessage(e: unknown): string {
  switch (errorCode(e)) {
    case "auth/invalid-email":
      return "That email address doesn't look right.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email or password.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try logging in.";
    case "auth/weak-password":
      return "Password must be at least 6 characters.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a moment and try again.";
    case "auth/network-request-failed":
      return "Network error. Check your connection and try again.";
    case "auth/user-disabled":
      return "This account has been disabled.";
    default:
      return "Something went wrong. Please try again.";
  }
}

export function errorMessage(e: unknown): string {
  switch (errorCode(e)) {
    case "firestore/permission-denied":
    case "storage/unauthorized":
      return "You don't have permission to do that.";
    case "firestore/unavailable":
      return "You appear to be offline. Try again when you're connected.";
    case "firestore/not-found":
      return "This item no longer exists.";
  }
  // Errors we throw ourselves carry a human-readable message
  if (e instanceof Error && !errorCode(e)) return e.message;
  return "Something went wrong. Please try again.";
}

export function showError(title: string, e: unknown) {
  console.warn(title, e);
  Alert.alert(title, errorMessage(e));
}
