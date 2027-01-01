import { auth } from "@/app/(auth)/auth";
import { claimGuestChat } from "@/lib/db/queries";
import { ChatbotError } from "@/lib/errors";
import { guestChatDraftSchema } from "@/lib/guest-chat";

export async function POST(request: Request) {
  const session = await auth();

  if (session?.user?.type !== "regular") {
    return new ChatbotError("unauthorized:chat").toResponse();
  }

  let draft: ReturnType<typeof guestChatDraftSchema.parse>;
  try {
    draft = guestChatDraftSchema.parse(await request.json());
  } catch {
    return new ChatbotError("bad_request:api").toResponse();
  }

  const chat = await claimGuestChat({
    id: draft.id,
    messages: draft.messages,
    userId: session.user.id,
  });

  return Response.json(chat, { status: 201 });
}
