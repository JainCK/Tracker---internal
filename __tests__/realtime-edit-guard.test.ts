import { describe, expect, it } from "vitest";
import { shouldSyncDraft } from "@/components/grid/editable-cells";

describe("shouldSyncDraft (Realtime edit guard)", () => {
  it("syncs when idle or when transitioning into edit mode, never mid-edit", () => {
    // Idle -> Idle (remote update updates displayed/idle state)
    expect(shouldSyncDraft(false, false)).toBe(true);
    // Idle -> Editing (entering edit mode initializes draft from latest value)
    expect(shouldSyncDraft(false, true)).toBe(true);
    // Editing -> Editing (remote update arrives while user is typing: DO NOT overwrite)
    expect(shouldSyncDraft(true, true)).toBe(false);
    // Editing -> Idle (exited edit mode: sync back to latest committed/remote value)
    expect(shouldSyncDraft(true, false)).toBe(true);
  });
});
