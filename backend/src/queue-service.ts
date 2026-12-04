/**
 * Core queue business rules — pure functions with no I/O.
 * Mirrors src/services/queue-service.ts. Keep in sync.
 */

export const QUEUE_STATUSES = [
  "WAITING",
  "CALLED",
  "SERVING",
  "COMPLETED",
  "SKIPPED",
  "CANCELLED",
] as const;

export type QueueStatus = (typeof QUEUE_STATUSES)[number];

/** Active = still occupies a place in the visible queue. */
export const ACTIVE_STATUSES: QueueStatus[] = ["WAITING", "CALLED", "SERVING"];

/** Allowed state transitions. Anything not listed is rejected. */
const ALLOWED_TRANSITIONS: Record<QueueStatus, QueueStatus[]> = {
  WAITING: ["CALLED", "SKIPPED", "CANCELLED"],
  CALLED: ["SERVING", "SKIPPED", "CANCELLED"],
  SERVING: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  SKIPPED: ["WAITING"],
  CANCELLED: [],
};

export function canTransition(from: QueueStatus, to: QueueStatus): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertTransition(from: QueueStatus, to: QueueStatus): void {
  if (!canTransition(from, to)) {
    throw new Error(`Invalid queue transition: ${from} → ${to}`);
  }
}

export interface QueueEntryLike {
  id: string;
  sequenceNumber: number;
  status: QueueStatus;
  serviceDurationMinutes: number;
}

export function getPosition(
  entries: QueueEntryLike[],
  entryId: string,
): number | null {
  const waiting = entries
    .filter((e) => e.status === "WAITING")
    .sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  const index = waiting.findIndex((e) => e.id === entryId);
  return index === -1 ? null : index + 1;
}

export function estimateWaitingMinutes(
  entries: QueueEntryLike[],
  entryId: string,
): number | null {
  const waiting = entries
    .filter((e) => e.status === "WAITING")
    .sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  const index = waiting.findIndex((e) => e.id === entryId);
  if (index === -1) return null;
  return waiting
    .slice(0, index)
    .reduce((sum, e) => sum + e.serviceDurationMinutes, 0);
}

export function nextEligible(
  entries: QueueEntryLike[],
): QueueEntryLike | null {
  const waiting = entries
    .filter((e) => e.status === "WAITING")
    .sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  return waiting[0] ?? null;
}

export function formatTicketNumber(sequenceNumber: number): string {
  return `Q-${String(sequenceNumber).padStart(4, "0")}`;
}
