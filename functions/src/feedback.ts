// Emails in-app feedback to the developer. Feedback is saved to Firestore first
// (feedback/{id}), so nothing is lost if sending the email fails.
import { logger } from "firebase-functions";
import { defineSecret } from "firebase-functions/params";
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import nodemailer from "nodemailer";

// Gmail account that sends (and receives) feedback, plus a Gmail app password.
// Stored as secrets so the address never lands in the repo.
const gmailUser = defineSecret("FEEDBACK_GMAIL_USER");
const gmailAppPassword = defineSecret("FEEDBACK_GMAIL_APP_PASSWORD");

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export const emailFeedback = onDocumentCreated(
  { document: "feedback/{feedbackId}", secrets: [gmailUser, gmailAppPassword] },
  async (event) => {
    const snap = event.data;
    if (!snap) return;
    const fb = snap.data() as {
      uid: string;
      displayName?: string;
      replyEmail?: string | null;
      category: string;
      message: string;
      platform?: string;
      appVersion?: string;
      createdAt?: string;
    };

    const user = gmailUser.value().trim();
    const transport = nodemailer.createTransport({
      service: "gmail",
      auth: { user, pass: gmailAppPassword.value().replace(/\s+/g, "") },
    });

    const lines: [string, string][] = [
      ["From", `${fb.displayName ?? "Unknown"} (uid ${fb.uid})`],
      ["Reply to", fb.replyEmail || "Not shared"],
      ["Type", fb.category],
      ["Device", `${fb.platform ?? "?"} · app ${fb.appVersion ?? "?"}`],
      ["Sent", fb.createdAt ?? ""],
      ["Feedback ID", event.params.feedbackId],
    ];

    try {
      await transport.sendMail({
        from: `SportPals Feedback <${user}>`,
        to: user,
        replyTo: fb.replyEmail || undefined,
        subject: `[SportPals ${fb.category}] ${fb.message.slice(0, 60).replace(/\s+/g, " ")}`,
        text: `${fb.message}\n\n---\n${lines.map(([k, v]) => `${k}: ${v}`).join("\n")}`,
        html:
          `<p style="white-space:pre-wrap">${escapeHtml(fb.message)}</p><hr>` +
          lines.map(([k, v]) => `<b>${k}:</b> ${escapeHtml(v)}`).join("<br>"),
      });
      await snap.ref.update({ emailed: true });
    } catch (e) {
      // Still readable in the Firebase console (Firestore → feedback)
      logger.error("Couldn't email feedback", { feedbackId: event.params.feedbackId, error: String(e) });
      await snap.ref.update({ emailed: false, emailError: String(e).slice(0, 300) });
    }
  },
);
