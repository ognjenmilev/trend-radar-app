export type ToolEvent = {
  name: string;
  url: string;
  status: "running" | "ok" | "error";
};

export type ChatRole = "user" | "assistant";
