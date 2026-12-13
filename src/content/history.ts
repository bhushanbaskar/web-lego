import { ContainerOrderEdit, ElementEdit, ThemePresetId } from '../shared/types';

export interface EditSnapshot {
  elements: Record<string, ElementEdit>;
  themePreset: ThemePresetId;
  swaps?: Record<string, ContainerOrderEdit>;
}

export function cloneSnapshot(snapshot: EditSnapshot): EditSnapshot {
  return {
    themePreset: snapshot.themePreset,
    elements: JSON.parse(JSON.stringify(snapshot.elements)) as Record<string, ElementEdit>,
    swaps: snapshot.swaps
      ? (JSON.parse(JSON.stringify(snapshot.swaps)) as Record<string, ContainerOrderEdit>)
      : {},
  };
}

export class HistoryManager {
  private undoStack: EditSnapshot[] = [];
  private redoStack: EditSnapshot[] = [];
  private maxEntries: number;
  private lastCoalesceKey: string | null = null;
  private lastCoalesceAt = 0;

  constructor(maxEntries = 50) {
    this.maxEntries = maxEntries;
  }

  push(previousState: EditSnapshot, coalesceKey?: string): void {
    const now = Date.now();
    if (
      coalesceKey &&
      coalesceKey === this.lastCoalesceKey &&
      now - this.lastCoalesceAt < 450 &&
      this.undoStack.length > 0
    ) {
      // Keep the earlier baseline snapshot for rapid continuous slider/color edits
      this.lastCoalesceAt = now;
      this.redoStack = [];
      return;
    }

    this.undoStack.push(cloneSnapshot(previousState));
    if (this.undoStack.length > this.maxEntries) {
      this.undoStack.shift();
    }
    this.redoStack = [];
    this.lastCoalesceKey = coalesceKey ?? null;
    this.lastCoalesceAt = now;
  }

  undo(currentState: EditSnapshot): EditSnapshot | null {
    const prev = this.undoStack.pop();
    if (!prev) return null;
    this.redoStack.push(cloneSnapshot(currentState));
    this.lastCoalesceKey = null;
    return cloneSnapshot(prev);
  }

  redo(currentState: EditSnapshot): EditSnapshot | null {
    const next = this.redoStack.pop();
    if (!next) return null;
    this.undoStack.push(cloneSnapshot(currentState));
    this.lastCoalesceKey = null;
    return cloneSnapshot(next);
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
    this.lastCoalesceKey = null;
    this.lastCoalesceAt = 0;
  }
}
