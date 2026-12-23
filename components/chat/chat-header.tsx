"use client";

import { MessageCirclePlus, PanelLeftIcon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { memo, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";
import { ModelSelectorCompact } from "./multimodal-input";
import { SidebarUserNav } from "./sidebar-user-nav";

function PureChatHeader({
  chatId: _chatId,
  isReadonly: _isReadonly,
  selectedModelId,
  onModelChange,
}: {
  chatId: string;
  isReadonly: boolean;
  selectedModelId: string;
  onModelChange?: (modelId: string) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { state, toggleSidebar, isMobile } = useSidebar();

  const isExistingChat = pathname.startsWith("/chat/");

  const handleNewChat = useCallback(() => {
    router.push("/");
  }, [router]);

  return (
    <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 bg-background px-3 md:px-5">
      {(isMobile || state === "collapsed") && (
        <Button
          aria-label="Toggle sidebar"
          className="text-muted-foreground"
          onClick={toggleSidebar}
          size="icon-sm"
          variant="ghost"
        >
          <PanelLeftIcon className="size-4" />
        </Button>
      )}

      <ModelSelectorCompact
        onModelChange={onModelChange}
        selectedModelId={selectedModelId}
      />

      <div className="ml-auto flex items-center gap-2">
        {isExistingChat && (
          <Button
            aria-label="New chat"
            className="text-muted-foreground"
            data-testid="header-new-chat"
            onClick={handleNewChat}
            size="icon-sm"
            variant="ghost"
          >
            <MessageCirclePlus size={4} />
            <span className="sr-only">New chat</span>
          </Button>
        )}
        <SidebarUserNav />
      </div>
    </header>
  );
}

export const ChatHeader = memo(
  PureChatHeader,
  (prevProps, nextProps) =>
    prevProps.chatId === nextProps.chatId &&
    prevProps.isReadonly === nextProps.isReadonly &&
    prevProps.selectedModelId === nextProps.selectedModelId
);
