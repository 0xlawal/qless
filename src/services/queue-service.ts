/**
 * Core queue business rules — pure functions with no I/O.
 * All state transitions are validated here AND enforced in the
 * database / server layer. Never trust client-side ordering.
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
  SKIPPED: ["WAITING"], // skipped customer may rejoin the back of the queue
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

/**
 * Position = number of eligible active entries ahead + 1.
 * Entries must already be scoped to one business and sorted by
 * sequenceNumber ascending. Only WAITING entries hold a position;
 * CALLED/SERVING are already being attended to.
 */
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

/**
 * Approximate wait = sum of estimated durations of WAITING entries
 * ahead of this customer (single-server assumption for the MVP).
 * Always labelled "approx." in the UI — never a guarantee.
 */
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

/** Next eligible customer in FIFO order, or null when the queue is empty. */
export function nextEligible(
  entries: QueueEntryLike[],
): QueueEntryLike | null {
  const waiting = entries
    .filter((e) => e.status === "WAITING")
    .sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  return waiting[0] ?? null;
}

/** Human-friendly ticket label derived from the queue sequence number. */
export function formatTicketNumber(sequenceNumber: number): string {
  return `Q-${String(sequenceNumber).padStart(4, "0")}`;
}
