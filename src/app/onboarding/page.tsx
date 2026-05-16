"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Radio, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";

type DraftTopic = {
  name: string;
  keywords: string;
};

export default function OnboardingPage() {
  const router = useRouter();
  const [drafts, setDrafts] = useState<DraftTopic[]>([]);
  const [name, setName] = useState("");
  const [keywords, setKeywords] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function addDraft() {
    const n = name.trim();
    const k = keywords.trim();
    if (!n || !k) {
      toast.error("Topic name and keywords are both required");
      return;
    }
    if (drafts.some((d) => d.name.toLowerCase() === n.toLowerCase())) {
      toast.error("You already added that topic");
      return;
    }
    if (drafts.length >= 5) {
      toast.error("Up to 5 topics for now");
      return;
    }
    setDrafts([...drafts, { name: n, keywords: k }]);
    setName("");
    setKeywords("");
  }

  function removeDraft(target: string) {
    setDrafts(drafts.filter((d) => d.name !== target));
  }

  async function submit() {
    if (drafts.length === 0) return;
    setSubmitting(true);
    try {
      const results = await Promise.allSettled(
        drafts.map((d) =>
          fetch("/api/topics", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: d.name, keywords: d.keywords, alert_level: 3 }),
          }).then((r) => {
            if (!r.ok) throw new Error(`${d.name}: ${r.status}`);
            return r.json();
          })
        )
      );
      const failed = results.filter((r) => r.status === "rejected");
      if (failed.length > 0) {
        toast.error(`${failed.length} topic${failed.length > 1 ? "s" : ""} failed to save`);
      } else {
        toast.success(`Tracking ${drafts.length} topic${drafts.length > 1 ? "s" : ""}`);
      }
      router.push("/dashboard");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  function skip() {
    router.push("/dashboard");
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center px-6 py-16"
      style={{ background: "var(--bg-base)" }}
    >
      <div className="w-full max-w-[520px]">
        <div className="flex items-center gap-2 mb-16">
          <Radio size={18} style={{ color: "var(--text-primary)" }} />
          <span
            style={{
              fontSize: 14,
              fontWeight: 500,
              color: "var(--text-primary)",
              letterSpacing: "-0.01em",
            }}
          >
            Trend Radar
          </span>
        </div>

        <h1
          style={{
            fontSize: 28,
            fontWeight: 500,
            color: "var(--text-primary)",
            letterSpacing: "-0.02em",
            lineHeight: 1.2,
          }}
        >
          Add the topics you want to track
        </h1>
        <p
          style={{
            fontSize: 14,
            color: "var(--text-secondary)",
            marginTop: 8,
            lineHeight: 1.5,
          }}
        >
          Give each topic a short name and a few keywords. We'll watch news + Reddit for matches.
          You can add more or fine-tune later.
        </p>

        <div className="mt-8 space-y-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Topic name (e.g. AI safety)"
            className="w-full h-10 rounded-md border-[0.5px] px-3"
            style={{
              background: "var(--bg-surface)",
              borderColor: "var(--border-default)",
              color: "var(--text-primary)",
              fontSize: 13,
            }}
          />
          <input
            type="text"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addDraft();
              }
            }}
            placeholder="Keywords, comma-separated (e.g. ai safety, alignment, llm risk)"
            className="w-full h-10 rounded-md border-[0.5px] px-3"
            style={{
              background: "var(--bg-surface)",
              borderColor: "var(--border-default)",
              color: "var(--text-primary)",
              fontSize: 13,
            }}
          />
          <Button variant="secondary" size="md" onClick={addDraft}>
            Add topic
          </Button>
        </div>

        {drafts.length > 0 && (
          <div className="mt-6 space-y-2">
            {drafts.map((d) => (
              <div
                key={d.name}
                className="flex items-start justify-between gap-3 rounded-md border-[0.5px] p-3"
                style={{
                  background: "var(--bg-surface)",
                  borderColor: "var(--border-default)",
                }}
              >
                <div className="min-w-0">
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 500,
                      color: "var(--text-primary)",
                    }}
                  >
                    {d.name}
                  </div>
                  <div
                    className="truncate"
                    style={{ fontSize: 12, color: "var(--text-tertiary)", marginTop: 2 }}
                  >
                    {d.keywords}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeDraft(d.name)}
                  aria-label={`Remove ${d.name}`}
                  style={{ color: "var(--text-tertiary)" }}
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-8 flex flex-col items-stretch gap-2">
          <Button
            variant="primary"
            size="lg"
            onClick={submit}
            disabled={drafts.length === 0 || submitting}
            trailingArrow
          >
            {submitting ? "Saving…" : "Continue"}
          </Button>
          <button
            type="button"
            onClick={skip}
            className="h-8 hover-text-primary transition-colors"
            style={{ fontSize: 12, color: "var(--text-tertiary)" }}
          >
            Skip for now
          </button>
        </div>
      </div>
    </div>
  );
}
