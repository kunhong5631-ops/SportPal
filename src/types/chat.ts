export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatarType?: "photo" | "preset" | "initials";
  senderPhotoURL?: string;
  senderPresetId?: string;
  senderAvatarColor?: string;
  text: string;
  createdAt: string;
}
