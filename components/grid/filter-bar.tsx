"use client";

import { useEffect, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import type { LeadChannel, LeadsFilterState } from "@/hooks/useLeads";
import type { OptionRow } from "@/hooks/useOptions";
import type { ProfileSummary } from "@/hooks/useProfiles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface FilterBarProps {
  filters: LeadsFilterState;
  statuses: OptionRow[];
  industries: OptionRow[];
  profiles: ProfileSummary[];
  onChange: (patch: Partial<LeadsFilterState>) => void;
}

const CHANNELS: Array<{ value: LeadChannel; label: string }> = [
  { value: "call", label: "Call" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "email", label: "Email" },
  { value: "meeting", label: "Meeting" },
];

export function FilterBar({
  filters,
  statuses,
  industries,
  profiles,
  onChange,
}: FilterBarProps) {
  const [searchInput, setSearchInput] = useState(filters.search);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  useEffect(() => {
    setSearchInput(filters.search);
  }, [filters.search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== filters.search) {
        onChange({ search: searchInput });
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, filters.search, onChange]);

  const activeDropdownCount = [
    filters.statusId,
    filters.industryId,
    filters.assignedTo,
    filters.channel,
    filters.dateFrom,
    filters.dateTo,
  ].filter(Boolean).length;

  const chips: Array<{ key: string; label: string; clear: () => void }> = [];

  if (filters.search.trim()) {
    chips.push({
      key: "search",
      label: `Search: "${filters.search.trim()}"`,
      clear: () => {
        setSearchInput("");
        onChange({ search: "" });
      },
    });
  }
  if (filters.statusId) {
    const label =
      statuses.find((s) => s.id === filters.statusId)?.label ?? "Status";
    chips.push({
      key: "status",
      label: `Status: ${label}`,
      clear: () => onChange({ statusId: null }),
    });
  }
  if (filters.industryId) {
    const label =
      industries.find((i) => i.id === filters.industryId)?.label ?? "Industry";
    chips.push({
      key: "industry",
      label: `Industry: ${label}`,
      clear: () => onChange({ industryId: null }),
    });
  }
  if (filters.assignedTo) {
    const label =
      profiles.find((p) => p.id === filters.assignedTo)?.full_name ?? "User";
    chips.push({
      key: "assigned",
      label: `Assigned: ${label}`,
      clear: () => onChange({ assignedTo: null }),
    });
  }
  if (filters.channel) {
    const label =
      CHANNELS.find((c) => c.value === filters.channel)?.label ??
      filters.channel;
    chips.push({
      key: "channel",
      label: `Channel: ${label}`,
      clear: () => onChange({ channel: null }),
    });
  }
  if (filters.dateFrom) {
    chips.push({
      key: "dateFrom",
      label: `From: ${filters.dateFrom}`,
      clear: () => onChange({ dateFrom: null }),
    });
  }
  if (filters.dateTo) {
    chips.push({
      key: "dateTo",
      label: `To: ${filters.dateTo}`,
      clear: () => onChange({ dateTo: null }),
    });
  }

  function clearAll() {
    setSearchInput("");
    onChange({
      search: "",
      statusId: null,
      industryId: null,
      assignedTo: null,
      channel: null,
      dateFrom: null,
      dateTo: null,
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 md:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            aria-label="Search leads"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search business, contact, phone…"
            className="h-11 pl-9 pr-8 md:h-9 md:text-sm"
          />
          {searchInput && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setSearchInput("");
                onChange({ search: "" });
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Mobile Filter Button */}
        <Button
          type="button"
          variant="outline"
          className="min-h-[44px] shrink-0 md:hidden"
          onClick={() => setMobileSheetOpen(true)}
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span>Filter</span>
          {activeDropdownCount > 0 && (
            <span className="rounded-full bg-indigo-600 px-1.5 py-0.5 text-xs font-semibold text-white">
              {activeDropdownCount}
            </span>
          )}
        </Button>

        {/* Desktop Inline Filters */}
        <div className="hidden flex-wrap items-center gap-2 md:flex">
          <select
            aria-label="Filter by status"
            value={filters.statusId ?? ""}
            onChange={(e) => onChange({ statusId: e.target.value || null })}
            className="h-9 rounded-lg border border-input bg-white px-2.5 text-sm text-slate-700"
          >
            <option value="">All statuses</option>
            {statuses.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by industry"
            value={filters.industryId ?? ""}
            onChange={(e) => onChange({ industryId: e.target.value || null })}
            className="h-9 rounded-lg border border-input bg-white px-2.5 text-sm text-slate-700"
          >
            <option value="">All industries</option>
            {industries.map((i) => (
              <option key={i.id} value={i.id}>
                {i.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by assignee"
            value={filters.assignedTo ?? ""}
            onChange={(e) => onChange({ assignedTo: e.target.value || null })}
            className="h-9 rounded-lg border border-input bg-white px-2.5 text-sm text-slate-700"
          >
            <option value="">All assignees</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by channel"
            value={filters.channel ?? ""}
            onChange={(e) =>
              onChange({
                channel: (e.target.value || null) as LeadChannel | null,
              })
            }
            className="h-9 rounded-lg border border-input bg-white px-2.5 text-sm text-slate-700"
          >
            <option value="">All channels</option>
            {CHANNELS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <input
              type="date"
              aria-label="Follow-up from date"
              value={filters.dateFrom ?? ""}
              onChange={(e) => onChange({ dateFrom: e.target.value || null })}
              className="h-9 rounded-lg border border-input bg-white px-2 text-sm text-slate-700"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              aria-label="Follow-up to date"
              value={filters.dateTo ?? ""}
              onChange={(e) => onChange({ dateTo: e.target.value || null })}
              className="h-9 rounded-lg border border-input bg-white px-2 text-sm text-slate-700"
            />
          </div>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {chips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700"
            >
              <span>{chip.label}</span>
              <button
                type="button"
                aria-label={`Remove ${chip.label}`}
                onClick={chip.clear}
                className="rounded-full p-0.5 hover:bg-indigo-100"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          {chips.length > 1 && (
            <button
              type="button"
              onClick={clearAll}
              className="px-2 py-0.5 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Clear all
            </button>
          )}
        </div>
      )}

      {/* Full-height Mobile Filter Sheet */}
      {mobileSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter leads"
          className="fixed inset-0 z-50 flex flex-col bg-white md:hidden"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="text-lg font-semibold text-slate-900">Filters</h2>
            <button
              type="button"
              aria-label="Close filters"
              onClick={() => setMobileSheetOpen(false)}
              className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            <div className="space-y-1.5">
              <Label htmlFor="m-filter-status">Status</Label>
              <select
                id="m-filter-status"
                value={filters.statusId ?? ""}
                onChange={(e) => onChange({ statusId: e.target.value || null })}
                className="flex h-11 w-full rounded-lg border border-input bg-white px-3 text-base text-slate-900"
              >
                <option value="">All statuses</option>
                {statuses.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="m-filter-industry">Industry</Label>
              <select
                id="m-filter-industry"
                value={filters.industryId ?? ""}
                onChange={(e) =>
                  onChange({ industryId: e.target.value || null })
                }
                className="flex h-11 w-full rounded-lg border border-input bg-white px-3 text-base text-slate-900"
              >
                <option value="">All industries</option>
                {industries.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="m-filter-assigned">Assigned to</Label>
              <select
                id="m-filter-assigned"
                value={filters.assignedTo ?? ""}
                onChange={(e) =>
                  onChange({ assignedTo: e.target.value || null })
                }
                className="flex h-11 w-full rounded-lg border border-input bg-white px-3 text-base text-slate-900"
              >
                <option value="">All assignees</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="m-filter-channel">Follow-up channel</Label>
              <select
                id="m-filter-channel"
                value={filters.channel ?? ""}
                onChange={(e) =>
                  onChange({
                    channel: (e.target.value || null) as LeadChannel | null,
                  })
                }
                className="flex h-11 w-full rounded-lg border border-input bg-white px-3 text-base text-slate-900"
              >
                <option value="">All channels</option>
                {CHANNELS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="m-filter-from">Follow-up from</Label>
                <Input
                  id="m-filter-from"
                  type="date"
                  value={filters.dateFrom ?? ""}
                  onChange={(e) =>
                    onChange({ dateFrom: e.target.value || null })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-filter-to">Follow-up to</Label>
                <Input
                  id="m-filter-to"
                  type="date"
                  value={filters.dateTo ?? ""}
                  onChange={(e) => onChange({ dateTo: e.target.value || null })}
                />
              </div>
            </div>
          </div>

          <div className="flex gap-2 border-t border-border p-4">
            <Button
              type="button"
              variant="outline"
              className="min-h-[44px] flex-1"
              onClick={() => {
                clearAll();
                setMobileSheetOpen(false);
              }}
            >
              Reset
            </Button>
            <Button
              type="button"
              className="min-h-[44px] flex-1"
              onClick={() => setMobileSheetOpen(false)}
            >
              Apply
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
