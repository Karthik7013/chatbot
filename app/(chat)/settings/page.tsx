import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { DeleteAllChatsSetting } from "@/components/chat/delete-all-chats-setting";

export default async function SettingsPage() {
  const session = await auth();

  if (session?.user?.type !== "regular") {
    redirect("/login");
  }

  return (
    <main
      className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-8 overflow-y-auto p-6 md:p-10"
    >
      <header className="space-y-2">
        <h1 className="font-semibold text-2xl">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your account and chat data.
        </p>
      </header>
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-medium text-lg">Data controls</h2>
          <p className="text-sm text-muted-foreground">
            Manage the conversations saved to your account.
          </p>
        </div>
        <DeleteAllChatsSetting />
      </section>
    </main>
  );
}
