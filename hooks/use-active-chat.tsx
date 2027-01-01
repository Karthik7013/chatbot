"use client";

import type { UseChatHelpers } from "@ai-sdk/react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { usePathname } from "next/navigation";
import {
  createContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import useSWR, { useSWRConfig } from "swr";
import { unstable_serialize } from "swr/infinite";
import { useDataStream } from "@/components/chat/data-stream-provider";
import { transferGuestChatDraft } from "@/components/chat/guest-chat-transfer";
import { getChatHistoryPaginationKey } from "@/components/chat/sidebar-history";
import { toast } from "@/components/chat/toast";
import type { VisibilityType } from "@/components/chat/visibility-selector";
import { useAutoResume } from "@/hooks/use-auto-resume";
import { DEFAULT_CHAT_MODEL } from "@/lib/ai/models";
import type { Vote } from "@/lib/db/schema";
import { ChatbotError } from "@/lib/errors";
import {
  GUEST_CHAT_STORAGE_KEY,
  type GuestChatDraft,
  guestChatDraftSchema,
} from "@/lib/guest-chat";
import type { ChatMessage } from "@/lib/types";
import { fetcher, fetchWithErrorHandlers, generateUUID } from "@/lib/utils";

type ActiveChatContextValue = {
  chatId: string;
  messages: ChatMessage[];
  setMessages: UseChatHelpers<ChatMessage>["setMessages"];
  sendMessage: UseChatHelpers<ChatMessage>["sendMessage"];
  status: UseChatHelpers<ChatMessage>["status"];
  stop: UseChatHelpers<ChatMessage>["stop"];
  regenerate: UseChatHelpers<ChatMessage>["regenerate"];
  addToolApprovalResponse: UseChatHelpers<ChatMessage>["addToolApprovalResponse"];
  input: string;
  setInput: Dispatch<SetStateAction<string>>;
  visibilityType: VisibilityType;
  isReadonly: boolean;
  isLoading: boolean;
  votes: Vote[] | undefined;
  currentModelId: string;
  setCurrentModelId: (id: string) => void;
};

const ActiveChatContext = createContext<ActiveChatContextValue | null>(null);

function extractChatId(pathname: string): string | null {
  const match = pathname.match(/\/chat\/([^/]+)/);
  return match ? match[1] : null;
}

function isConversationMessage(
  message: ChatMessage
): message is ChatMessage & { role: "user" | "assistant" } {
  return message.role === "user" || message.role === "assistant";
}

export function ActiveChatProvider({
  children,
  userType,
}: {
  children: ReactNode;
  userType: "guest" | "regular" | undefined;
}) {
  const pathname = usePathname();
  const { setDataStream, setWaitingStatus } = useDataStream();
  const { mutate } = useSWRConfig();

  const chatIdFromUrl = extractChatId(pathname);
  const isNewChat = !chatIdFromUrl;
  const newChatIdRef = useRef(generateUUID());
  const prevPathnameRef = useRef(pathname);

  if (isNewChat && prevPathnameRef.current !== pathname) {
    newChatIdRef.current = generateUUID();
  }
  prevPathnameRef.current = pathname;

  const chatId = chatIdFromUrl ?? newChatIdRef.current;

  const [currentModelId, setCurrentModelId] = useState(DEFAULT_CHAT_MODEL);
  const currentModelIdRef = useRef(currentModelId);
  useEffect(() => {
    currentModelIdRef.current = currentModelId;
  }, [currentModelId]);

  const [input, setInput] = useState("");
  const [guestDraft, setGuestDraft] = useState<GuestChatDraft | null>(null);
  const [guestDraftLoaded, setGuestDraftLoaded] = useState(false);
  const transferAttemptedForChat = useRef<string | null>(null);
  const restoringGuestChat = useRef<string | null>(null);

  useEffect(() => {
    try {
      const serializedDraft = window.sessionStorage.getItem(
        GUEST_CHAT_STORAGE_KEY
      );
      if (serializedDraft) {
        const parsedDraft = guestChatDraftSchema.safeParse(
          JSON.parse(serializedDraft)
        );
        if (parsedDraft.success) {
          setGuestDraft(parsedDraft.data);
        } else {
          console.error("Temporary chat data is invalid:", parsedDraft.error);
        }
      }
    } catch (error) {
      console.error("Unable to read temporary chat data:", error);
    }

    setGuestDraftLoaded(true);
  }, []);

  const { data: chatData, isLoading } = useSWR(
    isNewChat
      ? null
      : `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/messages?chatId=${chatId}`,
    fetcher,
    { revalidateOnFocus: false }
  );

  const initialMessages: ChatMessage[] = isNewChat
    ? []
    : (chatData?.messages ?? []);
  const visibility: VisibilityType = isNewChat
    ? "private"
    : (chatData?.visibility ?? "private");

  const {
    messages,
    setMessages,
    sendMessage,
    status,
    stop,
    regenerate,
    resumeStream,
    addToolApprovalResponse,
  } = useChat<ChatMessage>({
    generateId: generateUUID,
    id: chatId,
    messages: initialMessages,
    onData: (dataPart) => {
      if (dataPart.type === "data-waiting-status") {
        setWaitingStatus(dataPart.data);
        return;
      }
      setDataStream((ds) => (ds ? [...ds, dataPart] : []));
    },
    onError: (error) => {
      if (error instanceof ChatbotError) {
        toast({ description: error.message, type: "error" });
      } else {
        toast({
          description: error.message || "Oops, an error occurred!",
          type: "error",
        });
      }
    },
    onFinish: () => {
      mutate(unstable_serialize(getChatHistoryPaginationKey));
    },
    sendAutomaticallyWhen: ({ messages: currentMessages }) => {
      const lastMessage = currentMessages.at(-1);
      return (
        lastMessage?.parts?.some(
          (part) =>
            "state" in part &&
            part.state === "approval-responded" &&
            "approval" in part &&
            (part.approval as { approved?: boolean })?.approved === true
        ) ?? false
      );
    },
    transport: new DefaultChatTransport({
      api: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/chat`,
      fetch: fetchWithErrorHandlers,
      prepareSendMessagesRequest(request) {
        const lastMessage = request.messages.at(-1);
        const isToolApprovalContinuation =
          lastMessage?.role !== "user" ||
          request.messages.some((msg) =>
            msg.parts?.some((part) => {
              const { state } = part as { state?: string };
              return (
                state === "approval-responded" || state === "output-denied"
              );
            })
          );

        return {
          body: {
            id: request.id,
            ...(userType === "guest"
              ? {
                  messages: request.messages.filter(
                    (message) =>
                      message.role === "user" || message.role === "assistant"
                  ),
                }
              : isToolApprovalContinuation
                ? { messages: request.messages }
                : { message: lastMessage }),
            selectedChatModel: currentModelIdRef.current,
            selectedVisibilityType: visibility,
            ...request.body,
          },
        };
      },
    }),
  });

  useEffect(() => {
    if (!guestDraftLoaded || isNewChat || !guestDraft) {
      return;
    }

    if (guestDraft.id === chatId && messages.length === 0) {
      restoringGuestChat.current = chatId;
      setMessages(guestDraft.messages as ChatMessage[]);
    }
  }, [
    chatId,
    guestDraft,
    guestDraftLoaded,
    isNewChat,
    messages.length,
    setMessages,
  ]);

  useEffect(() => {
    if (!guestDraftLoaded || userType !== "guest") {
      return;
    }

    if (isNewChat) {
      window.sessionStorage.removeItem(GUEST_CHAT_STORAGE_KEY);
      setGuestDraft(null);
      return;
    }

    if (messages.length === 0) {
      if (restoringGuestChat.current === chatId) {
        return;
      }

      if (guestDraft?.id === chatId) {
        window.sessionStorage.removeItem(GUEST_CHAT_STORAGE_KEY);
        setGuestDraft(null);
      }
      return;
    }

    restoringGuestChat.current = null;
    const nextDraft = {
      id: chatId,
      messages: messages.filter(isConversationMessage),
    };
    try {
      window.sessionStorage.setItem(
        GUEST_CHAT_STORAGE_KEY,
        JSON.stringify(nextDraft)
      );
      if (guestDraft?.id !== chatId) {
        setGuestDraft(nextDraft);
      }
    } catch (error) {
      console.error("Unable to save temporary chat data:", error);
      toast({
        description: "This temporary chat could not be saved in this tab.",
        type: "error",
      });
    }
  }, [chatId, guestDraft, guestDraftLoaded, isNewChat, messages, userType]);

  useEffect(() => {
    if (
      userType !== "regular" ||
      guestDraft?.id !== chatId ||
      transferAttemptedForChat.current === chatId
    ) {
      return;
    }

    transferAttemptedForChat.current = chatId;
    transferGuestChatDraft(guestDraft)
      .then(() => {
        setGuestDraft(null);
        mutate(
          `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/messages?chatId=${chatId}`
        );
        mutate(unstable_serialize(getChatHistoryPaginationKey));
      })
      .catch((error: unknown) => {
        console.error("Unable to transfer temporary chat:", error);
        toast({
          description:
            "Your chat is still temporary. Refresh to retry saving it to your account.",
          type: "error",
        });
      });
  }, [chatId, guestDraft, mutate, userType]);

  useEffect(() => {
    if (status === "submitted" || status === "ready" || status === "error") {
      setWaitingStatus(undefined);
    }
  }, [status, setWaitingStatus]);

  const loadedChatIds = useRef(new Set<string>());

  if (isNewChat && !loadedChatIds.current.has(newChatIdRef.current)) {
    loadedChatIds.current.add(newChatIdRef.current);
  }

  useEffect(() => {
    if (loadedChatIds.current.has(chatId)) {
      return;
    }
    if (chatData?.messages) {
      loadedChatIds.current.add(chatId);
      setMessages(chatData.messages);
    }
  }, [chatId, chatData?.messages, setMessages]);

  const prevChatIdRef = useRef(chatId);
  useEffect(() => {
    if (prevChatIdRef.current !== chatId) {
      prevChatIdRef.current = chatId;
      if (isNewChat) {
        setMessages([]);
      }
    }
  }, [chatId, isNewChat, setMessages]);

  useEffect(() => {
    if (chatData && !isNewChat) {
      const cookieModel = document.cookie
        .split("; ")
        .find((row) => row.startsWith("chat-model="))
        ?.split("=")[1];
      if (cookieModel) {
        setCurrentModelId(decodeURIComponent(cookieModel));
      }
    }
  }, [chatData, isNewChat]);

  const hasAppendedQueryRef = useRef(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const query = params.get("query");
    if (query && !hasAppendedQueryRef.current) {
      hasAppendedQueryRef.current = true;
      window.history.replaceState(
        {},
        "",
        `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/chat/${chatId}`
      );
      sendMessage({
        parts: [{ text: query, type: "text" }],
        role: "user" as const,
      });
    }
  }, [sendMessage, chatId]);

  useAutoResume({
    autoResume: !isNewChat && !!chatData,
    initialMessages,
    resumeStream,
    setMessages,
  });

  const isGuestTransferPending =
    userType === "regular" &&
    !isNewChat &&
    (!guestDraftLoaded || guestDraft?.id === chatId);
  const isReadonly = isGuestTransferPending
    ? true
    : isNewChat
      ? false
      : (chatData?.isReadonly ?? false);

  const { data: votes } = useSWR<Vote[]>(
    !isReadonly && messages.length >= 2
      ? `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/vote?chatId=${chatId}`
      : null,
    fetcher,
    { revalidateOnFocus: false }
  );

  const value = useMemo<ActiveChatContextValue>(
    () => ({
      addToolApprovalResponse,
      chatId,
      currentModelId,
      input,
      isLoading: (!isNewChat && isLoading) || isGuestTransferPending,
      isReadonly,
      messages,
      regenerate,
      sendMessage,
      setCurrentModelId,
      setInput,
      setMessages,
      status,
      stop,
      visibilityType: visibility,
      votes,
    }),
    [
      chatId,
      messages,
      setMessages,
      sendMessage,
      status,
      stop,
      regenerate,
      addToolApprovalResponse,
      input,
      visibility,
      isReadonly,
      isNewChat,
      isLoading,
      isGuestTransferPending,
      votes,
      currentModelId,
    ]
  );

  return (
    <ActiveChatContext.Provider value={value}>
      {children}
    </ActiveChatContext.Provider>
  );
}

export function useActiveChat() {
  const context = useContext(ActiveChatContext);
  if (!context) {
    throw new Error("useActiveChat must be used within ActiveChatProvider");
  }
  return context;
}
