import { useState } from "react";
import { Alert } from "react-native";
import ReportSheet from "../components/moderation/ReportSheet";
import { ReportTarget } from "../lib/moderation";
import { useAuth } from "../store/AuthContext";
import { showError } from "../utils/errors";

/**
 * Report and block actions for any screen. Render `reportSheet` once in the
 * screen (or inside an open sheet, so it stacks on top of it).
 */
export function useModeration() {
  const { user, blockedUserIds, blockUser, unblockUser } = useAuth();
  const [reporting, setReporting] = useState<ReportTarget | null>(null);

  const isBlocked = (uid: string) => blockedUserIds.includes(uid);

  const confirmBlock = (uid: string, name: string) =>
    Alert.alert(
      `Block ${name}?`,
      "You won't see their games, tournaments or chat messages. They won't be notified. " +
        "You can unblock them from your profile.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Block",
          style: "destructive",
          onPress: () => blockUser(uid).catch((e) => showError("Couldn't block", e)),
        },
      ],
    );

  const unblock = (uid: string) =>
    unblockUser(uid).catch((e) => showError("Couldn't unblock", e));

  /** Report / block menu for a person (e.g. tapping someone in a roster). */
  const showUserActions = (uid: string, name: string) => {
    if (!user || uid === user.uid) return;
    Alert.alert(name, undefined, [
      { text: "Cancel", style: "cancel" },
      { text: "Report", onPress: () => setReporting({ type: "user", userId: uid, name }) },
      isBlocked(uid)
        ? { text: "Unblock", onPress: () => unblock(uid) }
        : { text: "Block", style: "destructive", onPress: () => confirmBlock(uid, name) },
    ]);
  };

  const afterReport = (target: ReportTarget) => {
    setReporting(null);
    const offerBlock = user && target.userId !== user.uid && !isBlocked(target.userId);
    const name = target.type === "user" ? target.name : "this person";
    Alert.alert(
      "Thanks for reporting",
      "We'll review it within 24 hours." + (offerBlock ? ` Do you also want to block ${name}?` : ""),
      offerBlock
        ? [
            { text: "Not now", style: "cancel" },
            {
              text: "Block",
              style: "destructive",
              onPress: () =>
                blockUser(target.userId).catch((e) => showError("Couldn't block", e)),
            },
          ]
        : [{ text: "OK" }],
    );
  };

  const reportSheet = reporting ? (
    <ReportSheet
      key={JSON.stringify(reporting)}
      target={reporting}
      onClose={() => setReporting(null)}
      onReported={() => afterReport(reporting)}
    />
  ) : null;

  return {
    reportSheet,
    report: setReporting,
    confirmBlock,
    unblock,
    isBlocked,
    showUserActions,
  };
}
