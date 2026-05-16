import { complete } from "@/lib/ai";

export interface ClusterInput {
  headline: string;
  sources: { headline: string; url: string }[];
}

export interface ChannelInput {
  name: string;
  instructions: string;
}

export interface SkillInput {
  name: string;
  body: string;
}

function buildSystemPrompt(channel: ChannelInput, skills: SkillInput[]): string {
  const parts: string[] = [
    `You are a social media content assistant. You generate posts for the channel "${channel.name}".`,
    "",
    "Follow these instructions exactly when writing the post:",
    "",
    channel.instructions,
  ];

  if (skills.length > 0) {
    parts.push("", "Apply the following skills as well:");
    for (const skill of skills) {
      parts.push("", `## ${skill.name}`, skill.body);
    }
  }

  parts.push(
    "",
    "Output the post as plain text only. No preamble, no explanation, no markdown fences — just the post itself, ready to copy-paste."
  );

  return parts.join("\n");
}

function buildUserMessage(cluster: ClusterInput): string {
  const sourceList = cluster.sources
    .map((s, i) => `${i + 1}. ${s.headline}\n   ${s.url}`)
    .join("\n\n");
  return [
    `News headline: ${cluster.headline}`,
    "",
    `Top sources:`,
    sourceList || "(no source details)",
    "",
    "Write the post now.",
  ].join("\n");
}

export async function generatePost(
  cluster: ClusterInput,
  channel: ChannelInput,
  skills: SkillInput[] = []
): Promise<string> {
  return complete({
    messages: [
      { role: "system", content: buildSystemPrompt(channel, skills) },
      { role: "user", content: buildUserMessage(cluster) },
    ],
    maxTokens: 1024,
  });
}
