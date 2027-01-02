"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

type ChatActionsContextValue = {
  pendingRenameChatId: string | null;
  requestRenameChat: (chatId: string) => void;
  clearRenameRequest: () => void;
};

const ChatActionsContext = createContext<ChatActionsContextValue | null>(null);

export function ChatActionsProvider({ children }: { children: ReactNode }) {
  const [pendingRenameChatId, setPendingRenameChatId] = useState<string | null>(
    null
  );

  const requestRenameChat = useCallback((chatId: string) => {
    setPendingRenameChatId(chatId);
  }, []);

  const clearRenameRequest = useCallback(() => {
    setPendingRenameChatId(null);
  }, []);

  const value = useMemo(
    () => ({
      clearRenameRequest,
      pendingRenameChatId,
      requestRenameChat,
    }),
    [clearRenameRequest, pendingRenameChatId, requestRenameChat]
  );

  return (
    <ChatActionsContext.Provider value={value}>
      {children}
    </ChatActionsContext.Provider>
  );
}

export function useChatActions() {
  const context = useContext(ChatActionsContext);

  if (!context) {
    throw new Error("useChatActions must be used within ChatActionsProvider");
  }

  return context;
}
