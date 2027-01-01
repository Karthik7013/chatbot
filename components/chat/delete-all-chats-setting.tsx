"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import { unstable_serialize } from "swr/infinite";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getChatHistoryPaginationKey } from "@/components/chat/sidebar-history";

export function DeleteAllChatsSetting() {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [confirmationText, setConfirmationText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDialogOpenChange = useCallback((open: boolean) => {
    setIsDialogOpen(open);
    if (!open) {
      setConfirmationText("");
    }
  }, []);

  const handleDeleteAll = useCallback(async () => {
    setIsDeleting(true);

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/history`,
        { method: "DELETE" }
      );

      if (!response.ok) {
        throw new Error("Failed to delete chats");
      }
    } catch {
      setIsDeleting(false);
      toast.error("Could not delete chats. Please try again.");
      return;
    }

    setIsDeleting(false);
    setIsDialogOpen(false);
    setConfirmationText("");
    void mutate(unstable_serialize(getChatHistoryPaginationKey), [], {
      revalidate: false,
    });
    router.replace("/");
    toast.success("All chats deleted");
  }, [mutate, router]);

  return (
    <>
      <section className="flex flex-col gap-4 rounded-xl border border-destructive/30 p-5">
        <div className="space-y-1">
          <h2 className="font-medium text-destructive">Delete all chats</h2>
          <p className="text-sm text-muted-foreground">
            Permanently delete all chats associated with your account. This
            cannot be undone.
          </p>
        </div>
        <div>
          <Button
            onClick={() => setIsDialogOpen(true)}
            type="button"
            variant="destructive"
          >
            Delete all chats
          </Button>
        </div>
      </section>

      <AlertDialog onOpenChange={handleDialogOpenChange} open={isDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete all chats permanently?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete every chat in your account. To
              confirm, type DELETE below.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <label className="sr-only" htmlFor="delete-all-chats-confirmation">
            Type DELETE to confirm
          </label>
          <Input
            autoComplete="off"
            autoFocus
            id="delete-all-chats-confirmation"
            onChange={(event) => setConfirmationText(event.target.value)}
            placeholder="Type DELETE to confirm"
            value={confirmationText}
          />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>
              Cancel
            </AlertDialogCancel>
            <Button
              disabled={confirmationText !== "DELETE" || isDeleting}
              onClick={handleDeleteAll}
              type="button"
              variant="destructive"
            >
              {isDeleting ? "Deleting..." : "Delete all chats"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
