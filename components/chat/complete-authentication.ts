"use client";

import { toast } from "@/components/chat/toast";
import {
  readGuestChatDraft,
  transferGuestChatDraft,
} from "./guest-chat-transfer";

export async function completeAuthentication({
  router,
  updateSession,
}: {
  router: {
    refresh: () => void;
    replace: (href: string) => void;
  };
  updateSession: () => Promise<unknown>;
}) {
  try {
    await updateSession();

    const draft = readGuestChatDraft();
    if (!draft) {
      router.replace("/");
      router.refresh();
      return;
    }

    try {
      await transferGuestChatDraft(draft);
    } catch (error) {
      console.error(
        "Unable to transfer temporary chat after authentication:",
        error
      );
      toast({
        description:
          "Your chat is still temporary. We’ll retry saving it when you return to it.",
        type: "error",
      });
    }

    router.replace(`/chat/${draft.id}`);
    router.refresh();
  } catch (error) {
    console.error("Unable to finish authentication:", error);
    toast({
      description: "You’re signed in, but couldn’t reopen your chat.",
      type: "error",
    });
    router.replace("/");
    router.refresh();
  }
}
