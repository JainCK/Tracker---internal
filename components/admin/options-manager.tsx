"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  OPTIONS_QUERY_KEY,
  useOptions,
  type OptionCategory,
  type OptionRow,
} from "@/hooks/useOptions";
import { optionCreateSchema, optionUpdateSchema } from "@/lib/schemas";
import type { TablesUpdate } from "@/lib/database.types";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const CATEGORIES: Array<{ id: OptionCategory; label: string }> = [
  { id: "lead_status", label: "Lead Status" },
  { id: "call_stage", label: "Call Stage" },
  { id: "whatsapp_status", label: "WhatsApp Status" },
  { id: "industry", label: "Industry" },
];

const COLOR_PRESETS = [
  "#64748B",
  "#3B82F6",
  "#F59E0B",
  "#8B5CF6",
  "#16A34A",
  "#DC2626",
  "#9CA3AF",
];

function slugKey(label: string): string {
  const base = label
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `${base || "option"}_${Math.random().toString(36).slice(2, 6)}`;
}

export function OptionsManager() {
  const queryClient = useQueryClient();
  const { byCategory, isLoading, error } = useOptions();

  const [category, setCategory] = useState<OptionCategory>("lead_status");
  const [newLabel, setNewLabel] = useState("");
  const [newColor, setNewColor] = useState("#3B82F6");
  const [newBehavior, setNewBehavior] = useState<"cold" | "warm" | "closed">(
    "warm"
  );
  const [editingLabels, setEditingLabels] = useState<Record<string, string>>(
    {}
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const items = byCategory[category];
  const supportsColor = category !== "industry";
  const supportsBehavior = category === "lead_status";

  const createMutation = useMutation({
    mutationFn: async () => {
      const parsed = optionCreateSchema.safeParse({
        category,
        label: newLabel,
        color: supportsColor ? newColor : null,
        behavior: supportsBehavior ? newBehavior : null,
      });
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message ?? "Invalid option");
      }

      const maxOrder = items.reduce(
        (acc, item) => Math.max(acc, item.sort_order),
        0
      );

      const supabase = createClient();
      const { error: insertErr } = await supabase.from("options").insert({
        category: parsed.data.category,
        key: slugKey(parsed.data.label),
        label: parsed.data.label,
        color: parsed.data.color ?? null,
        behavior: parsed.data.behavior ?? null,
        sort_order: maxOrder + 1,
        is_active: true,
      });
      if (insertErr) throw new Error(insertErr.message);
    },
    onSuccess: () => {
      setNewLabel("");
      setFeedback({ type: "success", text: "Option added." });
      void queryClient.invalidateQueries({ queryKey: OPTIONS_QUERY_KEY });
    },
    onError: (err: Error) => {
      setFeedback({ type: "error", text: err.message });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (input: {
      id: string;
      label?: string;
      color?: string | null;
      sortOrder?: number;
      isActive?: boolean;
    }) => {
      const parsed = optionUpdateSchema.safeParse(input);
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message ?? "Invalid update");
      }

      const patch: TablesUpdate<"options"> = {};
      if (parsed.data.label !== undefined) patch.label = parsed.data.label;
      if (parsed.data.color !== undefined) patch.color = parsed.data.color;
      if (parsed.data.sortOrder !== undefined)
        patch.sort_order = parsed.data.sortOrder;
      if (parsed.data.isActive !== undefined)
        patch.is_active = parsed.data.isActive;

      const supabase = createClient();
      const { error: updErr } = await supabase
        .from("options")
        .update(patch)
        .eq("id", parsed.data.id);
      if (updErr) throw new Error(updErr.message);
    },
    onSuccess: () => {
      setFeedback({ type: "success", text: "Option updated." });
      void queryClient.invalidateQueries({ queryKey: OPTIONS_QUERY_KEY });
    },
    onError: (err: Error) => {
      setFeedback({ type: "error", text: err.message });
    },
  });

  const reorderMutation = useMutation({
    mutationFn: async ({
      first,
      second,
    }: {
      first: OptionRow;
      second: OptionRow;
    }) => {
      const supabase = createClient();
      const firstOrder =
        first.sort_order === second.sort_order
          ? second.sort_order + 1
          : second.sort_order;
      const secondOrder = first.sort_order;

      const [r1, r2] = await Promise.all([
        supabase
          .from("options")
          .update({ sort_order: firstOrder })
          .eq("id", first.id),
        supabase
          .from("options")
          .update({ sort_order: secondOrder })
          .eq("id", second.id),
      ]);
      if (r1.error) throw new Error(r1.error.message);
      if (r2.error) throw new Error(r2.error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: OPTIONS_QUERY_KEY });
    },
    onError: (err: Error) => {
      setFeedback({ type: "error", text: err.message });
    },
  });

  function handleMove(index: number, direction: -1 | 1) {
    const target = index + direction;
    const current = items[index];
    const neighbor = items[target];
    if (!current || !neighbor) return;
    setFeedback(null);
    reorderMutation.mutate({ first: current, second: neighbor });
  }

  function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);
    createMutation.mutate();
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Options</h2>
        <p className="text-sm text-slate-500">
          Customize dropdown labels, colors, order, and active state. System
          rules use internal keys, so renaming labels is safe.
        </p>
      </div>

      {/* Category tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              setCategory(cat.id);
              setFeedback(null);
            }}
            className={cn(
              "min-h-[44px] rounded-lg border px-3.5 text-sm font-medium whitespace-nowrap transition-colors md:min-h-[36px]",
              category === cat.id
                ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                : "border-border bg-white text-slate-600 hover:bg-slate-50"
            )}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          role="status"
          className={
            feedback.type === "error"
              ? "rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              : "rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
          }
        >
          {feedback.text}
        </div>
      )}

      {/* Add new option */}
      <Card>
        <CardContent className="p-4">
          <form
            onSubmit={handleAdd}
            className="flex flex-col gap-3 md:flex-row md:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="new-option-label">New label</Label>
              <Input
                id="new-option-label"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Enter option name…"
                required
              />
            </div>

            {supportsBehavior && (
              <div className="space-y-1.5 md:w-36">
                <Label htmlFor="new-option-behavior">Behavior</Label>
                <select
                  id="new-option-behavior"
                  value={newBehavior}
                  onChange={(e) =>
                    setNewBehavior(e.target.value as "cold" | "warm" | "closed")
                  }
                  className="flex h-11 w-full rounded-lg border border-input bg-white px-3 text-base text-slate-900 md:h-10 md:text-sm"
                >
                  <option value="cold">Cold</option>
                  <option value="warm">Warm</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
            )}

            {supportsColor && (
              <div className="space-y-1.5">
                <Label htmlFor="new-option-color">Color</Label>
                <div className="flex items-center gap-2">
                  <input
                    id="new-option-color"
                    type="color"
                    value={newColor}
                    onChange={(e) => setNewColor(e.target.value)}
                    className="h-11 w-12 cursor-pointer rounded-lg border border-input bg-white p-1 md:h-10"
                  />
                  <div className="flex gap-1">
                    {COLOR_PRESETS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Select color ${hex}`}
                        onClick={() => setNewColor(hex)}
                        className={cn(
                          "h-6 w-6 rounded-full border",
                          newColor.toUpperCase() === hex
                            ? "ring-2 ring-indigo-600 ring-offset-1"
                            : "border-slate-300"
                        )}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            <Button
              type="submit"
              className="min-h-[44px] md:min-h-[40px]"
              disabled={createMutation.isPending}
            >
              <Plus className="h-4 w-4" />
              <span>Add</span>
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Options list */}
      {isLoading ? (
        <div className="rounded-lg border border-border bg-white p-6 text-sm text-slate-500">
          Loading options…
        </div>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error.message}
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((opt, index) => {
            const draftLabel = editingLabels[opt.id] ?? opt.label;
            const isDirty = draftLabel.trim() !== opt.label;

            return (
              <Card key={opt.id} className={cn(!opt.is_active && "opacity-60")}>
                <CardContent className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-11 w-11 md:h-9 md:w-9"
                        aria-label={`Move ${opt.label} up`}
                        disabled={index === 0 || reorderMutation.isPending}
                        onClick={() => handleMove(index, -1)}
                      >
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-11 w-11 md:h-9 md:w-9"
                        aria-label={`Move ${opt.label} down`}
                        disabled={
                          index === items.length - 1 ||
                          reorderMutation.isPending
                        }
                        onClick={() => handleMove(index, 1)}
                      >
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                    </div>

                    {supportsColor && (
                      <input
                        type="color"
                        aria-label={`Color for ${opt.label}`}
                        value={opt.color ?? "#64748B"}
                        onChange={(e) =>
                          updateMutation.mutate({
                            id: opt.id,
                            color: e.target.value,
                          })
                        }
                        className="h-11 w-11 cursor-pointer rounded-lg border border-input bg-white p-1 md:h-9 md:w-9"
                      />
                    )}

                    <Input
                      aria-label={`Label for ${opt.label}`}
                      value={draftLabel}
                      onChange={(e) =>
                        setEditingLabels((prev) => ({
                          ...prev,
                          [opt.id]: e.target.value,
                        }))
                      }
                      className="min-w-[160px] flex-1 sm:max-w-xs"
                    />

                    {isDirty && (
                      <Button
                        type="button"
                        size="sm"
                        className="min-h-[44px] md:min-h-[36px]"
                        disabled={updateMutation.isPending}
                        onClick={() =>
                          updateMutation.mutate({
                            id: opt.id,
                            label: draftLabel.trim(),
                          })
                        }
                      >
                        Save
                      </Button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                    <div className="flex items-center gap-2">
                      {supportsColor && (
                        <StatusBadge label={opt.label} color={opt.color} />
                      )}
                      {opt.behavior && (
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-600">
                          {opt.behavior}
                        </span>
                      )}
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant={opt.is_active ? "outline" : "default"}
                      className="min-h-[44px] md:min-h-[36px]"
                      disabled={updateMutation.isPending}
                      onClick={() =>
                        updateMutation.mutate({
                          id: opt.id,
                          isActive: !opt.is_active,
                        })
                      }
                    >
                      {opt.is_active ? "Deactivate" : "Activate"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
