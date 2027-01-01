"use client";

import {
  GUEST_CHAT_STORAGE_KEY,
  type GuestChatDraft,
  guestChatDraftSchema,
} from "@/lib/guest-chat";

export function readGuestChatDraft(): GuestChatDraft | null {
  const rawDraft = window.sessionStorage.getItem(GUEST_CHAT_STORAGE_KEY);

  if (!rawDraft) {
    return null;
  }

  try {
    const result = guestChatDraftSchema.safeParse(JSON.parse(rawDraft));
    if (result.success) {
      return result.data;
    }

    console.error("Temporary chat data is invalid:", result.error);
    return null;
  } catch (error) {
    console.error("Unable to read temporary chat data:", error);
    return null;
  }
}

export async function transferGuestChatDraft(
  draft: GuestChatDraft
): Promise<void> {
  const response = await fetch(
    `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/chat/claim`,
    {
      body: JSON.stringify(draft),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    }
  );

  if (!response.ok) {
    throw new Error("Unable to save the temporary chat to your account.");
  }

  const currentDraft = readGuestChatDraft();
  if (currentDraft?.id === draft.id) {
    window.sessionStorage.removeItem(GUEST_CHAT_STORAGE_KEY);
  }
}
