export const DEFAULT_CHAT_MODEL =
  process.env.NEXT_PUBLIC_NVIDIA_MODEL_ID ?? "meta/llama-3.1-8b-instruct";

export type ModelCapabilities = {
  tools: boolean;
  vision: boolean;
  reasoning: boolean;
};

export type ChatModel = {
  id: string;
  name: string;
  provider: string;
  description: string;
};

export const chatModels: ChatModel[] = [
  {
    description: "Model served by NVIDIA's OpenAI-compatible API",
    id: DEFAULT_CHAT_MODEL,
    name: DEFAULT_CHAT_MODEL,
    provider: "nvidia",
  },
];

export function getCapabilities(): Record<string, ModelCapabilities> {
  return {
    [DEFAULT_CHAT_MODEL]: { reasoning: false, tools: true, vision: false },
  };
}

export function getActiveModels(): ChatModel[] {
  return chatModels;
}

export const allowedModelIds = new Set(chatModels.map((m) => m.id));

export const modelsByProvider = chatModels.reduce(
  (acc, model) => {
    if (!acc[model.provider]) {
      acc[model.provider] = [];
    }
    acc[model.provider].push(model);
    return acc;
  },
  {} as Record<string, ChatModel[]>
);
