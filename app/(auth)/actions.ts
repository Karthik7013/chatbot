"use server";

import { z } from "zod";

import { auth } from "@/app/(auth)/auth";
import { createUser, getUser, transferGuestChatToUser } from "@/lib/db/queries";

import { signIn } from "./auth";

const authFormSchema = z.object({
  email: z.email(),
  password: z.string().min(6),
});

export type LoginActionState = {
  status: "idle" | "in_progress" | "success" | "failed" | "invalid_data";
};

async function transferExistingGuestChat({
  formData,
  guestUserId,
  userId,
}: {
  formData: FormData;
  guestUserId: string | null;
  userId: string;
}) {
  const chatId = z.uuid().safeParse(formData.get("guestChatId"));
  if (guestUserId && chatId.success) {
    await transferGuestChatToUser({
      chatId: chatId.data,
      guestUserId,
      userId,
    });
  }
}

export const login = async (
  _: LoginActionState,
  formData: FormData
): Promise<LoginActionState> => {
  try {
    const validatedData = authFormSchema.parse({
      email: formData.get("email"),
      password: formData.get("password"),
    });

    const previousSession = await auth();
    await signIn("credentials", {
      email: validatedData.email,
      password: validatedData.password,
      redirect: false,
    });

    const [user] = await getUser(validatedData.email);
    if (!user) {
      return { status: "failed" };
    }

    await transferExistingGuestChat({
      formData,
      guestUserId:
        previousSession?.user.type === "guest" ? previousSession.user.id : null,
      userId: user.id,
    });

    return { status: "success" };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { status: "invalid_data" };
    }

    return { status: "failed" };
  }
};

export type RegisterActionState = {
  status:
    | "idle"
    | "in_progress"
    | "success"
    | "failed"
    | "user_exists"
    | "invalid_data";
};

export const register = async (
  _: RegisterActionState,
  formData: FormData
): Promise<RegisterActionState> => {
  try {
    const validatedData = authFormSchema.parse({
      email: formData.get("email"),
      password: formData.get("password"),
    });

    const [user] = await getUser(validatedData.email);

    if (user) {
      return { status: "user_exists" } as RegisterActionState;
    }
    const previousSession = await auth();
    await createUser(validatedData.email, validatedData.password);
    await signIn("credentials", {
      email: validatedData.email,
      password: validatedData.password,
      redirect: false,
    });

    const [createdUser] = await getUser(validatedData.email);
    if (!createdUser) {
      return { status: "failed" };
    }

    await transferExistingGuestChat({
      formData,
      guestUserId:
        previousSession?.user.type === "guest" ? previousSession.user.id : null,
      userId: createdUser.id,
    });

    return { status: "success" };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { status: "invalid_data" };
    }

    return { status: "failed" };
  }
};
