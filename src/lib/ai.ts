import OpenAI from "openai";
import type {
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from "openai/resources/chat/completions";

// Cheap paid models on OpenRouter (covered by $5 credit). Order matters:
// Gemini Flash and DeepSeek have solid OpenAI-tool-calling support; Llama 3.3
// often emits function-call JSON inline as text instead of using the proper
// tool_calls field, which leaks to the UI. Keep Llama last.
export const MODELS = [
  "google/gemini-2.0-flash-001",
  "deepseek/deepseek-chat",
  "meta-llama/llama-3.3-70b-instruct",
] as const;

let _client: OpenAI | null = null;

function getClient(): OpenAI {
  if (!_client) {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      throw new Error(
        "OPENROUTER_API_KEY is not set. Add it to .env.local to enable AI features."
      );
    }
    _client = new OpenAI({
      apiKey,
      baseURL: "https://openrouter.ai/api/v1",
      defaultHeaders: {
        "HTTP-Referer": process.env.OPENROUTER_REFERER ?? "https://trend-radar.local",
        "X-Title": "Trend Radar",
      },
    });
  }
  return _client;
}

type ChatOpts = {
  messages: ChatCompletionMessageParam[];
  tools?: ChatCompletionTool[];
  maxTokens?: number;
  model?: string;
  // OpenRouter "web" plugin. Prepends Exa search results to the prompt before
  // sending to the model. We pass an explicit max_results=2 (vs the `:online`
  // default of 5) — that's ~$0.008/call instead of ~$0.02. Two results are
  // enough for the model to identify legitimate publishers without over-paying.
  // Use only for tasks that genuinely need fresh web context (RSS feed
  // discovery) — never chat or post generation.
  webSearch?: boolean;
};

function modelChain(override?: string): readonly string[] {
  if (!override) return MODELS;
  return [override, ...MODELS.filter((m) => m !== override)];
}

const WEB_PLUGIN = { id: "web", max_results: 2 };

// Retry on transient OpenRouter / upstream provider errors. 429 (rate limit),
// 408 (timeout), and 5xx all warrant trying the next model in the chain.
function isTransient(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  if (typeof status === "number") {
    if (status === 408 || status === 429) return true;
    if (status >= 500 && status < 600) return true;
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : "";
  return (
    msg.includes("rate limit") ||
    msg.includes("provider returned error") ||
    msg.includes("timeout")
  );
}

// Single-shot completion. Tries each model in turn on transient errors.
export async function complete(opts: ChatOpts): Promise<string> {
  const client = getClient();
  const chain = modelChain(opts.model);
  let lastErr: unknown = null;
  for (const model of chain) {
    try {
      const params = {
        model,
        messages: opts.messages,
        tools: opts.tools,
        max_tokens: opts.maxTokens ?? 1024,
        ...(opts.webSearch ? { plugins: [WEB_PLUGIN] } : {}),
      } as Parameters<typeof client.chat.completions.create>[0];
      const response = await client.chat.completions.create(params);
      if ("choices" in response) {
        return response.choices[0]?.message?.content?.trim() ?? "";
      }
      return "";
    } catch (err) {
      lastErr = err;
      if (!isTransient(err)) throw err;
      // fall through to next model
    }
  }
  throw lastErr ?? new Error("All models in fallback chain failed");
}

export type StreamChunk =
  | { type: "text"; delta: string }
  | { type: "tool_call"; id: string; name: string; arguments: string }
  | { type: "done" };

// Streaming completion. The `create({stream:true})` call resolves before any
// chunks are sent, so a 429 surfaces here and we can retry the next model.
// Once iteration starts, mid-stream failures abort the request as-is.
type RawStream = AsyncIterable<{
  choices: Array<{
    delta?: {
      content?: string;
      tool_calls?: Array<{
        index: number;
        id?: string;
        function?: { name?: string; arguments?: string };
      }>;
    };
  }>;
}>;

async function openStream(
  client: OpenAI,
  chain: readonly string[],
  opts: ChatOpts
): Promise<RawStream> {
  let lastErr: unknown = null;
  for (const model of chain) {
    try {
      const params = {
        model,
        messages: opts.messages,
        tools: opts.tools,
        max_tokens: opts.maxTokens ?? 2048,
        stream: true,
        ...(opts.webSearch ? { plugins: [WEB_PLUGIN] } : {}),
      } as Parameters<typeof client.chat.completions.create>[0];
      return (await client.chat.completions.create(params)) as unknown as RawStream;
    } catch (err) {
      lastErr = err;
      if (!isTransient(err)) throw err;
    }
  }
  throw lastErr ?? new Error("All models in fallback chain failed");
}

export async function* streamChat(opts: ChatOpts): AsyncGenerator<StreamChunk> {
  const client = getClient();
  const chain = modelChain(opts.model);
  const stream = await openStream(client, chain, opts);

  const toolAccum = new Map<number, { id: string; name: string; arguments: string }>();

  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta;
    if (!delta) continue;

    if (typeof delta.content === "string" && delta.content.length > 0) {
      yield { type: "text", delta: delta.content };
    }

    if (delta.tool_calls) {
      for (const tc of delta.tool_calls) {
        const idx = tc.index;
        const existing = toolAccum.get(idx) ?? { id: "", name: "", arguments: "" };
        if (tc.id) existing.id = tc.id;
        if (tc.function?.name) existing.name = tc.function.name;
        if (tc.function?.arguments) existing.arguments += tc.function.arguments;
        toolAccum.set(idx, existing);
      }
    }
  }

  for (const tc of toolAccum.values()) {
    if (tc.name) yield { type: "tool_call", id: tc.id, name: tc.name, arguments: tc.arguments };
  }
  yield { type: "done" };
}
