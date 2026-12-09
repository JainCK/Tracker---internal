"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import {
  useAddLeadNote,
  useDeleteLeadNote,
  useLeadNotes,
} from "@/hooks/useLeadNotes";
import { useProfiles } from "@/hooks/useProfiles";
import { formatDateTimeIst } from "@/lib/dates";
import { leadNoteSchema } from "@/lib/schemas";
import { Button } from "@/components/ui/button";

export function LeadNotes({ leadId }: { leadId: string }) {
  const currentUser = useCurrentUser();
  const { profileById } = useProfiles();
  const { data: notes = [], isLoading, error } = useLeadNotes(leadId);
  const addNote = useAddLeadNote(leadId);
  const deleteNote = useDeleteLeadNote(leadId);

  const [body, setBody] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const parsed = leadNoteSchema.safeParse({ body });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Enter a note");
      return;
    }

    try {
      await addNote.mutateAsync(parsed.data.body);
      setBody("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save note");
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="space-y-2">
        {formError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {formError}
          </div>
        )}
        <textarea
          rows={3}
          aria-label="Add a note"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write a note…"
          className="w-full rounded-lg border border-input bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
        />
        <div className="flex justify-end">
          <Button
            type="submit"
            size="sm"
            className="min-h-[44px] md:min-h-[36px]"
            disabled={addNote.isPending}
          >
            {addNote.isPending ? "Adding…" : "Add note"}
          </Button>
        </div>
      </form>

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading notes…</p>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error instanceof Error ? error.message : "Failed to load notes"}
        </div>
      ) : notes.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-slate-500">
          No notes yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {notes.map((note) => {
            const author = note.created_by
              ? (profileById.get(note.created_by)?.full_name ?? "Team member")
              : "Team member";
            const canDelete =
              Boolean(currentUser) &&
              (currentUser?.role === "admin" ||
                note.created_by === currentUser?.id);

            return (
              <div
                key={note.id}
                className="rounded-lg border border-border bg-slate-50 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-medium text-slate-600">
                    {author} · {formatDateTimeIst(note.created_at)}
                  </p>
                  {canDelete && (
                    <button
                      type="button"
                      aria-label="Delete note"
                      disabled={deleteNote.isPending}
                      onClick={() => deleteNote.mutate(note.id)}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">
                  {note.body}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
