"use client";

import { useEffect, useRef, useState } from "react";
import {
  Calendar,
  Check,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
} from "lucide-react";
import type { LeadChannel } from "@/hooks/useLeads";
import type { OptionRow } from "@/hooks/useOptions";
import { formatFollowupDate, todayIst } from "@/lib/dates";
import { StatusBadge } from "@/components/status-badge";
import { cn } from "@/lib/utils";

export type CellSaveState = "idle" | "saving" | "saved" | "error";

export function shouldSyncDraft(
  wasEditing: boolean,
  isEditing: boolean
): boolean {
  return !isEditing || !wasEditing;
}

function CellIndicator({ state }: { state: CellSaveState }) {
  if (state === "saving") {
    return (
      <Loader2
        aria-label="Saving"
        className="h-3.5 w-3.5 shrink-0 animate-spin text-indigo-600"
      />
    );
  }
  if (state === "saved") {
    return (
      <Check
        aria-label="Saved"
        className="h-3.5 w-3.5 shrink-0 text-emerald-600"
      />
    );
  }
  return null;
}

export function ChannelIcon({
  channel,
  className,
}: {
  channel: LeadChannel | null;
  className?: string;
}) {
  if (channel === "call")
    return <Phone className={cn("h-3.5 w-3.5", className)} />;
  if (channel === "email")
    return <Mail className={cn("h-3.5 w-3.5", className)} />;
  if (channel === "whatsapp") {
    return <MessageSquare className={cn("h-3.5 w-3.5", className)} />;
  }
  if (channel === "meeting") {
    return <Calendar className={cn("h-3.5 w-3.5", className)} />;
  }
  return null;
}

interface EditableTextCellProps {
  value: string | null;
  placeholder?: string;
  isEditing: boolean;
  saveState: CellSaveState;
  required?: boolean;
  onStartEdit: () => void;
  onStopEdit: (moveDelta?: number) => void;
  onSave: (nextValue: string | null) => void;
}

export function EditableTextCell({
  value,
  placeholder = "—",
  isEditing,
  saveState,
  required = false,
  onStartEdit,
  onStopEdit,
  onSave,
}: EditableTextCellProps) {
  const [draft, setDraft] = useState(value ?? "");
  const inputRef = useRef<HTMLInputElement>(null);
  const wasEditingRef = useRef(false);

  useEffect(() => {
    if (shouldSyncDraft(wasEditingRef.current, isEditing)) {
      setDraft(value ?? "");
    }
    wasEditingRef.current = isEditing;
  }, [value, isEditing]);

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing]);

  function commit(moveDelta?: number) {
    const trimmed = draft.trim();
    if (required && trimmed === "") {
      setDraft(value ?? "");
      onStopEdit(moveDelta);
      return;
    }
    const nextVal = trimmed === "" ? null : trimmed;
    if (nextVal !== (value ?? null)) {
      onSave(nextVal);
    }
    onStopEdit(moveDelta);
  }

  if (isEditing) {
    return (
      <input
        ref={inputRef}
        type="text"
        aria-label="Edit cell value"
        value={draft}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => commit()}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            e.stopPropagation();
            commit();
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            setDraft(value ?? "");
            onStopEdit();
          } else if (e.key === "Tab") {
            e.preventDefault();
            e.stopPropagation();
            commit(e.shiftKey ? -1 : 1);
          }
        }}
        className="h-7 w-full rounded border border-indigo-500 bg-white px-1.5 text-sm text-slate-900 focus:outline-none"
      />
    );
  }

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onStartEdit();
      }}
      className={cn(
        "flex h-full w-full cursor-text items-center justify-between gap-1 truncate rounded px-1",
        saveState === "error" && "ring-1 ring-red-500"
      )}
    >
      <span
        className={cn("truncate", !value && "text-slate-400")}
        title={value ?? undefined}
      >
        {value || placeholder}
      </span>
      <CellIndicator state={saveState} />
    </div>
  );
}

interface EditableSelectCellProps {
  value: string | null;
  options: Array<{ id: string; label: string; color?: string | null }>;
  showBadge?: boolean;
  allowEmpty?: boolean;
  emptyLabel?: string;
  isEditing: boolean;
  saveState: CellSaveState;
  onStartEdit: () => void;
  onStopEdit: (moveDelta?: number) => void;
  onSave: (nextId: string | null) => void;
}

export function EditableSelectCell({
  value,
  options,
  showBadge = false,
  allowEmpty = true,
  emptyLabel = "—",
  isEditing,
  saveState,
  onStartEdit,
  onStopEdit,
  onSave,
}: EditableSelectCellProps) {
  const selectRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (isEditing) {
      selectRef.current?.focus();
    }
  }, [isEditing]);

  const current = options.find((o) => o.id === value);

  if (isEditing) {
    return (
      <select
        ref={selectRef}
        aria-label="Select option"
        value={value ?? ""}
        onClick={(e) => e.stopPropagation()}
        onBlur={() => onStopEdit()}
        onChange={(e) => {
          const nextId = e.target.value || null;
          if (nextId !== value) {
            onSave(nextId);
          }
          onStopEdit();
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            onStopEdit();
          } else if (e.key === "Tab") {
            e.preventDefault();
            e.stopPropagation();
            onStopEdit(e.shiftKey ? -1 : 1);
          }
        }}
        className="h-7 w-full rounded border border-indigo-500 bg-white px-1 text-sm text-slate-900 focus:outline-none"
      >
        {allowEmpty && <option value="">{emptyLabel}</option>}
        {options.map((opt) => (
          <option key={opt.id} value={opt.id}>
            {opt.label}
          </option>
        ))}
      </select>
    );
  }

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onStartEdit();
      }}
      className={cn(
        "flex h-full w-full cursor-pointer items-center justify-between gap-1 truncate rounded px-1",
        saveState === "error" && "ring-1 ring-red-500"
      )}
    >
      {current ? (
        showBadge ? (
          <StatusBadge label={current.label} color={current.color} />
        ) : (
          <span className="truncate text-slate-800">{current.label}</span>
        )
      ) : (
        <span className="text-slate-400">{emptyLabel}</span>
      )}
      <CellIndicator state={saveState} />
    </div>
  );
}

interface EditableIndustryCellProps {
  industryId: string | null;
  industryOther: string | null;
  options: OptionRow[];
  isEditing: boolean;
  saveState: CellSaveState;
  onStartEdit: () => void;
  onStopEdit: (moveDelta?: number) => void;
  onSave: (patch: {
    industry_id: string | null;
    industry_other: string | null;
  }) => void;
}

export function EditableIndustryCell({
  industryId,
  industryOther,
  options,
  isEditing,
  saveState,
  onStartEdit,
  onStopEdit,
  onSave,
}: EditableIndustryCellProps) {
  const otherOption = options.find((o) => o.key === "other");
  const [selectedId, setSelectedId] = useState(industryId ?? "");
  const [otherText, setOtherText] = useState(industryOther ?? "");
  const selectRef = useRef<HTMLSelectElement>(null);
  const wasEditingRef = useRef(false);

  useEffect(() => {
    if (shouldSyncDraft(wasEditingRef.current, isEditing)) {
      setSelectedId(industryId ?? "");
      setOtherText(industryOther ?? "");
    }
    wasEditingRef.current = isEditing;
  }, [industryId, industryOther, isEditing]);

  useEffect(() => {
    if (isEditing) {
      selectRef.current?.focus();
    }
  }, [isEditing]);

  const isOtherSelected = Boolean(otherOption && selectedId === otherOption.id);
  const current = options.find((o) => o.id === industryId);
  const displayLabel =
    current?.key === "other" && industryOther
      ? `Other: ${industryOther}`
      : (current?.label ?? "—");

  if (isEditing) {
    return (
      <div
        className="flex w-full items-center gap-1"
        onClick={(e) => e.stopPropagation()}
      >
        <select
          ref={selectRef}
          aria-label="Industry"
          value={selectedId}
          onChange={(e) => {
            const nextId = e.target.value;
            setSelectedId(nextId);
            if (!otherOption || nextId !== otherOption.id) {
              onSave({
                industry_id: nextId || null,
                industry_other: null,
              });
              onStopEdit();
            }
          }}
          onBlur={() => {
            if (!isOtherSelected) {
              onStopEdit();
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              onStopEdit();
            } else if (e.key === "Tab" && !isOtherSelected) {
              e.preventDefault();
              e.stopPropagation();
              onStopEdit(e.shiftKey ? -1 : 1);
            }
          }}
          className="h-7 min-w-0 flex-1 rounded border border-indigo-500 bg-white px-1 text-xs text-slate-900 focus:outline-none"
        >
          <option value="">—</option>
          {options.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>

        {isOtherSelected && (
          <input
            type="text"
            aria-label="Specify other industry"
            value={otherText}
            placeholder="Specify…"
            onChange={(e) => setOtherText(e.target.value)}
            onBlur={() => {
              onSave({
                industry_id: selectedId || null,
                industry_other: otherText.trim() || null,
              });
              onStopEdit();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.stopPropagation();
                onSave({
                  industry_id: selectedId || null,
                  industry_other: otherText.trim() || null,
                });
                onStopEdit();
              } else if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                onStopEdit();
              } else if (e.key === "Tab") {
                e.preventDefault();
                e.stopPropagation();
                onSave({
                  industry_id: selectedId || null,
                  industry_other: otherText.trim() || null,
                });
                onStopEdit(e.shiftKey ? -1 : 1);
              }
            }}
            className="h-7 w-24 rounded border border-indigo-500 bg-white px-1 text-xs text-slate-900 focus:outline-none"
          />
        )}
      </div>
    );
  }

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onStartEdit();
      }}
      className={cn(
        "flex h-full w-full cursor-pointer items-center justify-between gap-1 truncate rounded px-1",
        saveState === "error" && "ring-1 ring-red-500"
      )}
    >
      <span
        className={cn("truncate", !current && "text-slate-400")}
        title={displayLabel}
      >
        {displayLabel}
      </span>
      <CellIndicator state={saveState} />
    </div>
  );
}

interface EditableFollowupCellProps {
  date: string | null;
  channel: LeadChannel | null;
  isClosed: boolean;
  isEditing: boolean;
  saveState: CellSaveState;
  onStartEdit: () => void;
  onStopEdit: (moveDelta?: number) => void;
  onSave: (patch: {
    next_followup_date: string | null;
    next_followup_channel: LeadChannel | null;
  }) => void;
}

export function EditableFollowupCell({
  date,
  channel,
  isClosed,
  isEditing,
  saveState,
  onStartEdit,
  onStopEdit,
  onSave,
}: EditableFollowupCellProps) {
  const [draftDate, setDraftDate] = useState(date ?? "");
  const [draftChannel, setDraftChannel] = useState<LeadChannel>(
    channel ?? "call"
  );
  const dateRef = useRef<HTMLInputElement>(null);
  const wasEditingRef = useRef(false);

  useEffect(() => {
    if (shouldSyncDraft(wasEditingRef.current, isEditing)) {
      setDraftDate(date ?? "");
      setDraftChannel(channel ?? "call");
    }
    wasEditingRef.current = isEditing;
  }, [date, channel, isEditing]);

  useEffect(() => {
    if (isEditing) {
      dateRef.current?.focus();
    }
  }, [isEditing]);

  const today = todayIst();
  const isOverdue = Boolean(!isClosed && date && date < today);
  const isToday = Boolean(!isClosed && date && date === today);

  function commit(moveDelta?: number) {
    const nextDate = draftDate || null;
    const nextChannel = nextDate ? draftChannel : null;
    if (nextDate !== (date ?? null) || nextChannel !== (channel ?? null)) {
      onSave({
        next_followup_date: nextDate,
        next_followup_channel: nextChannel,
      });
    }
    onStopEdit(moveDelta);
  }

  if (isEditing) {
    return (
      <div
        className="flex w-full items-center gap-1"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          ref={dateRef}
          type="date"
          aria-label="Follow-up date"
          value={draftDate}
          onChange={(e) => setDraftDate(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.stopPropagation();
              commit();
            } else if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              onStopEdit();
            } else if (e.key === "Tab") {
              e.preventDefault();
              e.stopPropagation();
              commit(e.shiftKey ? -1 : 1);
            }
          }}
          className="h-7 min-w-0 flex-1 rounded border border-indigo-500 bg-white px-1 text-xs text-slate-900 focus:outline-none"
        />
        <select
          aria-label="Follow-up channel"
          value={draftChannel}
          onChange={(e) => setDraftChannel(e.target.value as LeadChannel)}
          onBlur={() => commit()}
          className="h-7 rounded border border-indigo-500 bg-white px-1 text-xs text-slate-900 focus:outline-none"
        >
          <option value="call">Call</option>
          <option value="whatsapp">WA</option>
          <option value="email">Email</option>
          <option value="meeting">Meet</option>
        </select>
      </div>
    );
  }

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onStartEdit();
      }}
      className={cn(
        "flex h-full w-full cursor-pointer items-center justify-between gap-1 truncate rounded px-1",
        saveState === "error" && "ring-1 ring-red-500"
      )}
    >
      {date ? (
        <span
          className={cn(
            "inline-flex items-center gap-1 text-xs font-medium",
            isOverdue
              ? "text-red-700"
              : isToday
                ? "text-amber-800"
                : "text-slate-700"
          )}
        >
          <ChannelIcon channel={channel} />
          <span>{formatFollowupDate(date)}</span>
        </span>
      ) : (
        <span className="text-slate-400">—</span>
      )}
      <CellIndicator state={saveState} />
    </div>
  );
}
