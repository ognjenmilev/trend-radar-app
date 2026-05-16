import type { ChatCompletionTool } from "openai/resources/chat/completions";

export const FETCH_ARTICLE_TOOL: ChatCompletionTool = {
  type: "function",
  function: {
    name: "fetch_article",
    description:
      "Fetch the full text body of a news article by URL. Use this when the user asks for depth on a specific story and the cluster's snippet is not enough. Returns plain text (up to ~8,000 characters) or an error message prefixed with '[fetch_article failed]'.",
    parameters: {
      type: "object",
      properties: {
        url: {
          type: "string",
          description:
            "The article URL. Must match the Primary URL of one of the clusters in the system context.",
        },
      },
      required: ["url"],
    },
  },
};

export const MAX_TOOL_CALLS_PER_TURN = 3;
