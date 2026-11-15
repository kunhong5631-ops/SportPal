import { getApp } from "@react-native-firebase/app";
import { getFunctions, httpsCallable } from "@react-native-firebase/functions";

const deleteAccountFn = httpsCallable<void, { deleted: boolean }>(
  getFunctions(getApp()),
  "deleteAccount",
);

/**
 * Permanently deletes the signed-in user's account and data via the
 * deleteAccount Cloud Function (it needs admin access to other users' games).
 */
export async function deleteMyAccount(): Promise<void> {
  await deleteAccountFn();
}
