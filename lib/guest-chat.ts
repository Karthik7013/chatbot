import { z } from "zod";

const guestMessageSchema = z.object({
  id: z.uuid(),
  parts: z.array(z.record(z.string(), z.unknown())),
  role: z.enum(["user", "assistant"]),
});

export const guestChatDraftSchema = z.object({
  id: z.uuid(),
  messages: z.array(guestMessageSchema).min(1),
});

export type GuestChatDraft = z.infer<typeof guestChatDraftSchema>;

export const GUEST_CHAT_STORAGE_KEY = "temporary-chat";
