"use client";

import { useEffect, useRef, useState } from "react";
import { Radio, ChevronDown } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/input";
import { SectionLabel } from "@/components/ui/section-label";
import { KpiStrip, type KpiItem } from "@/components/ui/kpi-strip";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { GeneratePostButton } from "@/components/generate-post-dialog";
import { timeAgo } from "@/lib/time";
import { cn } from "@/lib/utils";

type Trend = {
  id: string;
  headline: string;
  velocity: number;
  source_count: number;
  first_seen_at: string;
  top_sources: { name: string; url: string }[];
  topic_names: string[];
};

type Feed = {
  hot: Trend[];
  rising: Trend[];
  cooling: Trend[];
  lastSyncAt: string | null;
};

function formatVelocity(v: number): string {
  if (v >= 10) return v.toFixed(0);
  if (v >= 1) return v.toFixed(1);
  return v.toFixed(2);
}

function clusterIdOf(t: Trend): number {
  return Number(t.id.replace(/^c/, ""));
}

function TrendMeta({ t }: { t: Trend }) {
  const age = timeAgo(t.first_seen_at);
  return (
    <div
      className="tabular flex items-center gap-3"
      style={{ fontSize: 11, color: "var(--text-tertiary)" }}
    >
      <span>{t.source_count} sources</span>
      <span>·</span>
      <span>{age}</span>
      {t.topic_names.length > 0 && (
        <>
          <span>·</span>
          <span className="truncate">{t.topic_names[0]}</span>
        </>
      )}
    </div>
  );
}

function HeroCard({ t }: { t: Trend }) {
  const top = t.top_sources[0];
  return (
    <Card variant="hero" className="flex items-start justify-between gap-8">
      <div className="flex-1 min-w-0">
        <a
          href={top?.url ?? "#"}
          target="_blank"
          rel="noreferrer"
          style={{
            fontSize: 19,
            fontWeight: 500,
            color: "var(--text-primary)",
            lineHeight: 1.25,
            letterSpacing: "-0.01em",
          }}
          className="block hover:opacity-85"
          data-trend-anchor
        >
          {t.headline}
        </a>
        <div className="mt-3">
          <TrendMeta t={t} />
        </div>
        {t.top_sources.length > 0 && (
          <div
            className="mt-3 flex items-center gap-2 flex-wrap"
            style={{ fontSize: 12, color: "var(--text-secondary)" }}
          >
            {t.top_sources.slice(0, 3).map((s, i) => (
              <span key={i} className="truncate max-w-[150px]">
                {s.name}
                {i < t.top_sources.length - 1 && i < 2 ? " ·" : ""}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="shrink-0 text-right flex flex-col items-end">
        <GeneratePostButton cluster={{ clusterId: clusterIdOf(t), headline: t.headline }} />
        <div
          className="tabular mt-1"
          style={{
            fontSize: 44,
            fontWeight: 500,
            color: "var(--text-primary)",
            lineHeight: 1.1,
            letterSpacing: "-0.02em",
          }}
        >
          {formatVelocity(t.velocity)}
        </div>
        <div
          className="tabular"
          style={{
            fontSize: 11,
            color: "var(--text-tertiary)",
            marginTop: 2,
            textTransform: "uppercase",
            letterSpacing: "0.1em",
          }}
        >
          per hour
        </div>
      </div>
    </Card>
  );
}

function StandardCard({ t }: { t: Trend }) {
  const top = t.top_sources[0];
  return (
    <Card variant="standard" className="flex flex-col gap-3 min-w-0">
      <a
        href={top?.url ?? "#"}
        target="_blank"
        rel="noreferrer"
        style={{
          fontSize: 14,
          fontWeight: 500,
          color: "var(--text-primary)",
          lineHeight: 1.35,
        }}
        className="block hover:opacity-85"
      >
        {t.headline}
      </a>
      <div className="flex items-center justify-between gap-4">
        <TrendMeta t={t} />
        <div className="flex items-center gap-2">
          <GeneratePostButton cluster={{ clusterId: clusterIdOf(t), headline: t.headline }} />
          <span
            className="tabular"
            style={{ fontSize: 22, fontWeight: 500, color: "var(--text-primary)", lineHeight: 1.1 }}
          >
            {formatVelocity(t.velocity)}
          </span>
        </div>
      </div>
    </Card>
  );
}

function StackedRow({ t, isLast }: { t: Trend; isLast: boolean }) {
  const top = t.top_sources[0];
  return (
    <div
      className="flex items-center gap-4 py-3"
      style={{
        borderBottom: isLast ? "none" : "0.5px solid var(--border-subtle)",
      }}
    >
      <div className="flex-1 min-w-0">
        <a
          href={top?.url ?? "#"}
          target="_blank"
          rel="noreferrer"
          style={{
            fontSize: 13,
            color: "var(--text-primary)",
            lineHeight: 1.4,
          }}
          className="block truncate hover:opacity-85"
        >
          {t.headline}
        </a>
        <div className="mt-1">
          <TrendMeta t={t} />
        </div>
      </div>
      <GeneratePostButton cluster={{ clusterId: clusterIdOf(t), headline: t.headline }} />
      <div
        className="tabular shrink-0 text-right"
        style={{ fontSize: 15, fontWeight: 500, color: "var(--text-primary)" }}
      >
        {formatVelocity(t.velocity)}
      </div>
    </div>
  );
}

function SkeletonBar({ w }: { w: string }) {
  return (
    <div
      className="h-3 animate-pulse"
      style={{ width: w, background: "var(--bg-hover)" }}
    />
  );
}

function SectionDivider({
  label,
  count,
}: {
  label: string;
  count: number;
}) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <SectionLabel count={count} className="!mb-0 shrink-0">
        {label}
      </SectionLabel>
      <div
        className="flex-1"
        style={{ height: "0.5px", background: "var(--border-subtle)" }}
      />
    </div>
  );
}

function SkeletonCard() {
  return (
    <Card variant="standard" className="flex flex-col gap-2">
      <SkeletonBar w="80%" />
      <SkeletonBar w="60%" />
      <SkeletonBar w="40%" />
    </Card>
  );
}

function matches(t: Trend, q: string): boolean {
  const hay = (
    t.headline + " " +
    t.topic_names.join(" ") + " " +
    t.top_sources.map((s) => s.name).join(" ")
  ).toLowerCase();
  return hay.includes(q);
}

function passesFilters(t: Trend, topic: string, source: string): boolean {
  if (topic && !t.topic_names.includes(topic)) return false;
  if (source && !t.top_sources.some((s) => s.name === source)) return false;
  return true;
}

export default function DashboardPage() {
  const [feed, setFeed] = useState<Feed | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [window24h, setWindow24h] = useState(true);
  const [topicFilter, setTopicFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const url = window24h ? "/api/news" : "/api/news?window=all";
        const res = await fetch(url);
        const data = (await res.json()) as Feed;
        if (!cancelled) {
          setFeed(data);
          setLoading(false);
        }
      } catch {
        if (!cancelled) setLoading(false);
      }
    }
    function onVisible() {
      // Background tabs get setInterval throttled to 1/min or worse, so the
      // 60s poll effectively stops. Refetch immediately when the tab regains
      // focus so the user sees fresh data without a manual reload.
      if (document.visibilityState === "visible") load();
    }
    load();
    const id = setInterval(load, 60_000);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [window24h]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "j" && e.key !== "k") return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }
      e.preventDefault();
      const anchors = Array.from(
        document.querySelectorAll<HTMLElement>("[data-trend-anchor]")
      );
      if (anchors.length === 0) return;
      const current = document.activeElement as HTMLElement | null;
      const currentIdx = current ? anchors.indexOf(current) : -1;
      const delta = e.key === "j" ? 1 : -1;
      const nextIdx = currentIdx === -1
        ? (delta === 1 ? 0 : anchors.length - 1)
        : (currentIdx + delta + anchors.length) % anchors.length;
      anchors[nextIdx].focus();
      anchors[nextIdx].scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
        return;
      }
      if (e.key === "Escape" && document.activeElement === searchRef.current) {
        setQuery("");
        searchRef.current?.blur();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const hot = feed?.hot ?? [];
  const rising = feed?.rising ?? [];
  const cooling = feed?.cooling ?? [];
  const nothingYet = !loading && feed && hot.length + rising.length + cooling.length === 0;

  const q = query.trim().toLowerCase();
  const isSearching = q.length > 0;
  const isFiltering = topicFilter !== "" || sourceFilter !== "";
  const apply = (list: Trend[]) =>
    list.filter(
      (t) =>
        (!isSearching || matches(t, q)) &&
        passesFilters(t, topicFilter, sourceFilter)
    );
  const filteredHot = apply(hot);
  const filteredRising = apply(rising);
  const filteredCooling = apply(cooling);
  const searchEmpty =
    (isSearching || isFiltering) &&
    filteredHot.length + filteredRising.length + filteredCooling.length === 0;

  // Build dropdown options from current feed
  const topicOptions = Array.from(
    new Set(
      [...hot, ...rising, ...cooling].flatMap((t) => t.topic_names)
    )
  ).sort();
  const sourceOptions = Array.from(
    new Set(
      [...hot, ...rising, ...cooling].flatMap((t) => t.top_sources.map((s) => s.name))
    )
  ).sort();

  const totalSignals = hot.length + rising.length + cooling.length;
  const activeSources = new Set<string>();
  for (const t of [...hot, ...rising, ...cooling]) {
    for (const s of t.top_sources) activeSources.add(s.name);
  }
  const kpis: KpiItem[] = [
    { label: "Total signals", value: totalSignals, tone: "neutral" },
    { label: "Hot", value: hot.length, tone: "danger", strip: hot.length > 0 },
    { label: "Rising", value: rising.length, tone: "warning" },
    { label: "Active sources", value: activeSources.size, tone: "neutral" },
  ];

  return (
    <div>
      {/* Custom header: logo+live, search, filters. Stacks on mobile, row on desktop. */}
      <div
        className="flex flex-col md:flex-row md:items-center gap-3 md:gap-4 pb-4 md:pb-6 mb-4 md:mb-6"
        style={{ borderBottom: "0.5px solid var(--border-subtle)" }}
      >
        <div className="hidden md:flex items-center gap-2 shrink-0">
          <Radio size={18} style={{ color: "var(--text-primary)" }} />
          <span style={{ fontSize: 14, fontWeight: 500, color: "var(--text-primary)" }}>
            Trend Radar
          </span>
        </div>
        <div className="flex-1 min-w-0 md:max-w-md">
          <div className="relative">
            <SearchInput
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search trends"
              className="pr-12"
            />
            <span
              className="tabular hidden md:flex absolute right-2 top-1/2 -translate-y-1/2 items-center gap-1 px-1.5 h-5"
              style={{
                fontSize: 10,
                color: "var(--text-tertiary)",
                border: "0.5px solid var(--border-subtle)",
              }}
            >
              ⌘K
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap md:shrink-0">
          <SearchableSelect
            value={topicFilter}
            onChange={setTopicFilter}
            options={topicOptions}
            placeholder="All topics"
            ariaLabel="Filter by topic"
          />
          <Button
            variant={window24h ? "primary" : "secondary"}
            size="sm"
            onClick={() => setWindow24h((v) => !v)}
            aria-pressed={window24h}
          >
            24h
          </Button>
          <SearchableSelect
            value={sourceFilter}
            onChange={setSourceFilter}
            options={sourceOptions}
            placeholder="All sources"
            ariaLabel="Filter by source"
          />
        </div>
      </div>

      {loading && (
        <div className="flex flex-col gap-6">
          <SectionDivider label="HOT" count={0} />
          <Card variant="hero" className="flex flex-col gap-3">
            <SkeletonBar w="70%" />
            <SkeletonBar w="50%" />
            <SkeletonBar w="40%" />
          </Card>
          <div className="grid grid-cols-2 gap-4">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        </div>
      )}

      {nothingYet && !isSearching && (
        <div className="py-16 text-center" style={{ color: "var(--text-secondary)", fontSize: 13 }}>
          {window24h ? (
            <>No trends in the last 24 hours. Run <code className="tabular">npm run pipeline</code> to ingest.</>
          ) : (
            <>No trends yet. Run <code className="tabular">npm run pipeline</code> to ingest.</>
          )}
        </div>
      )}

      {searchEmpty && (
        <div className="py-16 text-center" style={{ color: "var(--text-secondary)", fontSize: 13 }}>
          No trends match &ldquo;{query}&rdquo;.
        </div>
      )}

      {!loading && !nothingYet && !searchEmpty && (
        <>
          <div className="mb-8">
            <KpiStrip items={kpis} />
          </div>
          <div className="flex flex-col gap-10">
          {filteredHot.length > 0 && (
            <section>
              <SectionDivider label="HOT" count={filteredHot.length} />
              <div className="flex flex-col gap-4">
                <HeroCard t={filteredHot[0]} />
                {filteredHot.length > 1 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(isSearching ? filteredHot.slice(1) : filteredHot.slice(1, 3)).map((t) => (
                      <StandardCard key={t.id} t={t} />
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {filteredRising.length > 0 && (
            <section>
              <SectionDivider label="RISING" count={filteredRising.length} />
              <Card variant="standard" className="!py-1 !px-5">
                {filteredRising.map((t, i) => (
                  <StackedRow key={t.id} t={t} isLast={i === filteredRising.length - 1} />
                ))}
              </Card>
            </section>
          )}

          {filteredCooling.length > 0 && (
            <section>
              <SectionDivider label="COOLING" count={filteredCooling.length} />
              <details
                {...(isSearching ? { open: true } : {})}
                className="group"
                style={{
                  border: "0.5px dashed var(--border-subtle)",
                  padding: "14px 18px",
                }}
              >
                <summary
                  className="cursor-pointer flex items-center justify-between"
                  style={{ fontSize: 13, color: "var(--text-secondary)" }}
                >
                  <span>{filteredCooling.length} cooling stories</span>
                  <ChevronDown
                    size={14}
                    className="transition-transform group-open:rotate-180"
                    style={{ color: "var(--text-tertiary)" }}
                  />
                </summary>
                <div className="mt-2">
                  {filteredCooling.map((t, i) => (
                    <StackedRow key={t.id} t={t} isLast={i === filteredCooling.length - 1} />
                  ))}
                </div>
              </details>
            </section>
          )}
          </div>
        </>
      )}

      <div
        className="mt-12 pt-4 tabular flex items-center justify-between"
        style={{ fontSize: 11, color: "var(--text-tertiary)", borderTop: "0.5px solid var(--border-subtle)" }}
      >
        <span>
          Last sync · {feed?.lastSyncAt ? timeAgo(feed.lastSyncAt) : "—"}
        </span>
        <span>Press J/K to navigate</span>
      </div>
    </div>
  );
}
