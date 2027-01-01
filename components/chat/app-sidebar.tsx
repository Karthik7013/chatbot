"use client";

import {
  PanelLeftIcon,
  PenSquareIcon,
  SearchIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import type { User } from "next-auth";
import { useCallback } from "react";
import { SidebarHistory } from "@/components/chat/sidebar-history";
import { SidebarUserNav } from "@/components/chat/sidebar-user-nav";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";

export function AppSidebar({ user }: { user: User | undefined }) {
  const router = useRouter();
  const { setOpenMobile, toggleSidebar } = useSidebar();
  const isGuest = !user || user.type === "guest";

  const handleToggleSidebar = useCallback(() => {
    toggleSidebar();
  }, [toggleSidebar]);

  const handleSearch = useCallback(() => {
    // Placeholder: chat history search/filter not yet wired up.
  }, []);

  const handleNewChat = useCallback(() => {
    setOpenMobile(false);
    router.push("/");
  }, [router, setOpenMobile]);

  const handleGuestLogin = useCallback(() => {
    setOpenMobile(false);
    router.push("/login");
  }, [router, setOpenMobile]);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="flex flex-row items-center justify-between h-14 px-4">
        <span className="truncate text-lg font-semibold tracking-tight text-foreground group-data-[collapsible=icon]:hidden">
          Chatbot
        </span>
        <div className="flex items-center gap-1 group-data-[collapsible=icon]:hidden">
          <Button
            aria-label="Search chats"
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
            onClick={handleSearch}
            variant="ghost"
          >
            <SearchIcon size={20} strokeWidth={2} />
            <span className="sr-only">Search</span>
          </Button>
          <Button
            aria-label="Toggle sidebar"
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
            onClick={handleToggleSidebar}
            variant="ghost"
          >
            <PanelLeftIcon size={20} strokeWidth={2} />
            <span className="sr-only">Toggle sidebar</span>
          </Button>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup className="px-3 pt-1">
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  className="h-9 rounded-lg text-[13px] text-sidebar-foreground/80 transition-colors duration-150 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                  onClick={handleNewChat}
                  tooltip="New Chat"
                >
                  <PenSquareIcon className="size-4" />
                  <span className="font-medium">New chat</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarHistory user={user} />
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border px-3 pb-3 pt-2">
        {user?.type === "regular" ? (
          <SidebarUserNav user={user} />
        ) : (
          isGuest && (
            <div className="rounded-xl border border-sidebar-border/70 bg-sidebar-accent/35 p-3 group-data-[collapsible=icon]:hidden">
              <div className="text-[13px] font-medium text-sidebar-foreground">
                Save your chats
              </div>
              <p className="mt-1 text-[12px] leading-4 text-sidebar-foreground/60">
                Sign in to keep and revisit your conversations.
              </p>
              <Button
                className="mt-3 h-8 w-full rounded-lg text-[13px]"
                onClick={handleGuestLogin}
                size="sm"
                type="button"
                variant="default"
              >
                Log in
              </Button>
            </div>
          )
        )}
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
