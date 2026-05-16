"use client";

import { useEffect, useState } from "react";
import { MoreHorizontal, Sparkles, Plus, Wand2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { SectionLabel } from "@/components/ui/section-label";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toaster";

type Channel = {
  id: number;
  name: string;
  instructions: string;
  include_in_alerts: boolean;
  skill_ids: number[];
  created_at: string;
  updated_at: string;
};

type Skill = {
  id: number;
  name: string;
  body: string;
  created_at: string;
  updated_at: string;
};

type ChannelForm = {
  id?: number;
  name: string;
  instructions: string;
  include_in_alerts: boolean;
  skill_ids: number[];
};

type SkillForm = {
  id?: number;
  name: string;
  body: string;
};

const blankChannel: ChannelForm = {
  name: "",
  instructions: "",
  include_in_alerts: false,
  skill_ids: [],
};

const blankSkill: SkillForm = {
  name: "",
  body: "",
};

export default function ContentPage() {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingChannel, setEditingChannel] = useState<ChannelForm | null>(null);
  const [savingChannel, setSavingChannel] = useState(false);

  const [editingSkill, setEditingSkill] = useState<SkillForm | null>(null);
  const [savingSkill, setSavingSkill] = useState(false);

  async function load() {
    const [channelsRes, skillsRes] = await Promise.all([
      fetch("/api/channels"),
      fetch("/api/skills"),
    ]);
    const channelsData = (await channelsRes.json()) as Channel[];
    const skillsData = (await skillsRes.json()) as Skill[];
    setChannels(channelsData);
    setSkills(skillsData);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  function openAddChannel() {
    setEditingChannel({ ...blankChannel });
  }

  function openEditChannel(c: Channel) {
    setEditingChannel({
      id: c.id,
      name: c.name,
      instructions: c.instructions,
      include_in_alerts: c.include_in_alerts,
      skill_ids: [...c.skill_ids],
    });
  }

  function toggleSkillOnForm(skillId: number) {
    if (!editingChannel) return;
    const has = editingChannel.skill_ids.includes(skillId);
    setEditingChannel({
      ...editingChannel,
      skill_ids: has
        ? editingChannel.skill_ids.filter((id) => id !== skillId)
        : [...editingChannel.skill_ids, skillId],
    });
  }

  async function saveChannel() {
    if (!editingChannel) return;
    if (!editingChannel.name.trim() || !editingChannel.instructions.trim()) {
      toast.error("Name and instructions required");
      return;
    }
    setSavingChannel(true);
    try {
      const isEdit = editingChannel.id !== undefined;
      const url = isEdit ? `/api/channels/${editingChannel.id}` : "/api/channels";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editingChannel.name.trim(),
          instructions: editingChannel.instructions.trim(),
          include_in_alerts: editingChannel.include_in_alerts,
          skill_ids: editingChannel.skill_ids,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await load();
      setEditingChannel(null);
      toast.success(isEdit ? "Channel updated" : "Channel added");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSavingChannel(false);
    }
  }

  async function removeChannel(id: number) {
    if (!confirm("Delete this channel?")) return;
    try {
      const res = await fetch(`/api/channels/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setChannels((prev) => prev.filter((c) => c.id !== id));
      toast.success("Channel deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  function openAddSkill() {
    setEditingSkill({ ...blankSkill });
  }

  function openEditSkill(s: Skill) {
    setEditingSkill({ id: s.id, name: s.name, body: s.body });
  }

  async function saveSkill() {
    if (!editingSkill) return;
    if (!editingSkill.name.trim() || !editingSkill.body.trim()) {
      toast.error("Name and body required");
      return;
    }
    setSavingSkill(true);
    try {
      const isEdit = editingSkill.id !== undefined;
      const url = isEdit ? `/api/skills/${editingSkill.id}` : "/api/skills";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editingSkill.name.trim(),
          body: editingSkill.body.trim(),
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await load();
      setEditingSkill(null);
      toast.success(isEdit ? "Skill updated" : "Skill added");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSavingSkill(false);
    }
  }

  async function removeSkill(id: number) {
    if (
      !confirm(
        "Delete this skill? It will be detached from any channels using it."
      )
    )
      return;
    try {
      const res = await fetch(`/api/skills/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await load();
      toast.success("Skill deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  const skillNameById = new Map(skills.map((s) => [s.id, s.name]));

  return (
    <>
      <PageHeader
        title="Content"
        subtitle="Channels for generating social media posts from your news"
        action={
          <Button variant="primary" onClick={openAddChannel}>
            <Plus size={14} />
            Add channel
          </Button>
        }
      />

      {loading ? (
        <div style={{ color: "var(--text-tertiary)", fontSize: 13 }}>Loading…</div>
      ) : (
        <>
          {channels.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="No channels yet"
              description="Add a channel (e.g. LinkedIn, X, YouTube) with custom writing instructions. Click Generate Post on any news to produce a draft."
              action={
                <Button variant="primary" onClick={openAddChannel}>
                  <Plus size={14} />
                  Add channel
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {channels.map((c) => {
                const preview = c.instructions.length > 140
                  ? c.instructions.slice(0, 140).trim() + "…"
                  : c.instructions;
                const attachedNames = c.skill_ids
                  .map((id) => skillNameById.get(id))
                  .filter((n): n is string => Boolean(n));
                return (
                  <Card
                    key={c.id}
                    variant="standard"
                    interactive
                    onClick={() => openEditChannel(c)}
                    className="flex flex-col gap-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex items-center gap-2">
                        <span
                          className="truncate"
                          style={{
                            fontSize: 14,
                            fontWeight: 500,
                            color: "var(--text-primary)",
                          }}
                        >
                          {c.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                        {attachedNames.map((name) => (
                          <Badge key={name} color="info">
                            {name}
                          </Badge>
                        ))}
                        {c.include_in_alerts ? (
                          <Badge color="success">in alerts</Badge>
                        ) : null}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                            <button
                              className="h-7 w-7 flex items-center justify-center hover-bg hover-text-primary transition-colors"
                              style={{ color: "var(--text-tertiary)" }}
                              aria-label="Channel actions"
                            >
                              <MoreHorizontal size={14} />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                            <DropdownMenuItem onSelect={() => openEditChannel(c)}>Edit</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem destructive onSelect={() => removeChannel(c.id)}>
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                    <div
                      style={{
                        fontSize: 13,
                        color: "var(--text-secondary)",
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {preview}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          <div className="mt-8 mb-3.5 flex items-center justify-between">
            <SectionLabel count={skills.length} className="mb-0">
              Skills
            </SectionLabel>
            <Button variant="secondary" onClick={openAddSkill}>
              <Plus size={14} />
              Add skill
            </Button>
          </div>
          {skills.length === 0 ? (
            <EmptyState
              icon={Wand2}
              title="No skills yet"
              description="Skills are reusable writing snippets — tone, formula, persona — that you attach to channels. Each attached skill gets appended to the system prompt at post-generation time."
              action={
                <Button variant="primary" onClick={openAddSkill}>
                  <Plus size={14} />
                  Add skill
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {skills.map((s) => {
                const preview =
                  s.body.length > 140 ? s.body.slice(0, 140).trim() + "…" : s.body;
                return (
                  <Card
                    key={s.id}
                    variant="standard"
                    interactive
                    onClick={() => openEditSkill(s)}
                    className="flex flex-col gap-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex items-center gap-2">
                        <span
                          className="truncate"
                          style={{
                            fontSize: 14,
                            fontWeight: 500,
                            color: "var(--text-primary)",
                          }}
                        >
                          {s.name}
                        </span>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <button
                            className="h-7 w-7 flex items-center justify-center hover-bg hover-text-primary transition-colors"
                            style={{ color: "var(--text-tertiary)" }}
                            aria-label="Skill actions"
                          >
                            <MoreHorizontal size={14} />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenuItem onSelect={() => openEditSkill(s)}>Edit</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem destructive onSelect={() => removeSkill(s.id)}>
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <div
                      style={{
                        fontSize: 13,
                        color: "var(--text-secondary)",
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {preview}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Channel dialog */}
      <Dialog
        open={editingChannel !== null}
        onOpenChange={(open) => !open && setEditingChannel(null)}
      >
        <DialogContent>
          {editingChannel && (
            <>
              <DialogHeader title={editingChannel.id ? "Edit channel" : "Add channel"} />
              <DialogDescription>
                Instructions define how posts are written for this channel — tone, length, format, hashtags, persona. Attached skills are appended to the prompt at generation time.
              </DialogDescription>

              <div className="mt-4 flex flex-col gap-4">
                <div>
                  <label
                    style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)" }}
                    className="block mb-2"
                  >
                    Name
                  </label>
                  <Input
                    autoFocus
                    value={editingChannel.name}
                    onChange={(e) =>
                      setEditingChannel({ ...editingChannel, name: e.target.value })
                    }
                    placeholder="My LinkedIn"
                  />
                </div>
                <div>
                  <label
                    style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)" }}
                    className="block mb-2"
                  >
                    Instructions
                  </label>
                  <Textarea
                    rows={10}
                    value={editingChannel.instructions}
                    onChange={(e) =>
                      setEditingChannel({ ...editingChannel, instructions: e.target.value })
                    }
                    placeholder={
                      "I'm a compliance officer writing for enterprise IT leaders.\n\nTone: confident, conversational, no jargon.\nLength: 3–5 short paragraphs.\nFormat: Hook → insight → takeaway → question to drive engagement.\nEnd with 3–5 relevant hashtags."
                    }
                  />
                </div>

                <div>
                  <label
                    style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)" }}
                    className="block mb-2"
                  >
                    Attached skills
                  </label>
                  {skills.length === 0 ? (
                    <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>
                      No skills yet. Add one in the Skills section below to attach it here.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      {skills.map((s) => {
                        const checked = editingChannel.skill_ids.includes(s.id);
                        return (
                          <label
                            key={s.id}
                            className="flex items-start gap-2 cursor-pointer"
                            style={{ fontSize: 13 }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSkillOnForm(s.id)}
                              style={{ marginTop: 3 }}
                            />
                            <span style={{ color: "var(--text-primary)" }}>
                              {s.name}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)" }}>
                      Include in alerts
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>
                      Auto-generate a post for this channel inside each alert email / Slack message.
                    </div>
                  </div>
                  <Switch
                    checked={editingChannel.include_in_alerts}
                    onCheckedChange={(v) =>
                      setEditingChannel({ ...editingChannel, include_in_alerts: v })
                    }
                  />
                </div>
              </div>

              <DialogFooter>
                <Button variant="ghost" onClick={() => setEditingChannel(null)} disabled={savingChannel}>
                  Cancel
                </Button>
                <Button variant="primary" onClick={saveChannel} disabled={savingChannel}>
                  {savingChannel ? "Saving…" : editingChannel.id ? "Save" : "Add channel"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Skill dialog */}
      <Dialog
        open={editingSkill !== null}
        onOpenChange={(open) => !open && setEditingSkill(null)}
      >
        <DialogContent>
          {editingSkill && (
            <>
              <DialogHeader title={editingSkill.id ? "Edit skill" : "Add skill"} />
              <DialogDescription>
                A skill is a reusable snippet — tone, formula, persona — that gets appended to the prompt for every channel it&apos;s attached to.
              </DialogDescription>

              <div className="mt-4 flex flex-col gap-4">
                <div>
                  <label
                    style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)" }}
                    className="block mb-2"
                  >
                    Name
                  </label>
                  <Input
                    autoFocus
                    value={editingSkill.name}
                    onChange={(e) =>
                      setEditingSkill({ ...editingSkill, name: e.target.value })
                    }
                    placeholder="Paul Graham essay tone"
                  />
                </div>
                <div>
                  <label
                    style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)" }}
                    className="block mb-2"
                  >
                    Body
                  </label>
                  <Textarea
                    rows={10}
                    value={editingSkill.body}
                    onChange={(e) =>
                      setEditingSkill({ ...editingSkill, body: e.target.value })
                    }
                    placeholder={
                      "Write in short, punchy sentences. Use everyday language. Lead with the surprise. End on a question that keeps the reader thinking."
                    }
                  />
                </div>
              </div>

              <DialogFooter>
                <Button variant="ghost" onClick={() => setEditingSkill(null)} disabled={savingSkill}>
                  Cancel
                </Button>
                <Button variant="primary" onClick={saveSkill} disabled={savingSkill}>
                  {savingSkill ? "Saving…" : editingSkill.id ? "Save" : "Add skill"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
