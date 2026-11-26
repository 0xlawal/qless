import { describe, expect, it } from "vitest";
import {
  canTransition,
  estimateWaitingMinutes,
  formatTicketNumber,
  getPosition,
  nextEligible,
  type QueueEntryLike,
} from "../../src/services/queue-service";

const entries: QueueEntryLike[] = [
  { id: "a", sequenceNumber: 1, status: "WAITING", serviceDurationMinutes: 20 },
  { id: "b", sequenceNumber: 2, status: "WAITING", serviceDurationMinutes: 30 },
  { id: "c", sequenceNumber: 3, status: "WAITING", serviceDurationMinutes: 15 },
  { id: "d", sequenceNumber: 4, status: "SERVING", serviceDurationMinutes: 30 },
  { id: "e", sequenceNumber: 5, status: "COMPLETED", serviceDurationMinutes: 20 },
];

describe("canTransition", () => {
  it("allows the happy path WAITING → CALLED → SERVING → COMPLETED", () => {
    expect(canTransition("WAITING", "CALLED")).toBe(true);
    expect(canTransition("CALLED", "SERVING")).toBe(true);
    expect(canTransition("SERVING", "COMPLETED")).toBe(true);
  });

  it("rejects terminal states leaving their state", () => {
    expect(canTransition("COMPLETED", "WAITING")).toBe(false);
    expect(canTransition("CANCELLED", "WAITING")).toBe(false);
  });

  it("allows cancellation from WAITING, CALLED and SERVING only", () => {
    expect(canTransition("WAITING", "CANCELLED")).toBe(true);
    expect(canTransition("CALLED", "CANCELLED")).toBe(true);
    expect(canTransition("SERVING", "CANCELLED")).toBe(true);
    expect(canTransition("COMPLETED", "CANCELLED")).toBe(false);
  });
});

describe("getPosition", () => {
  it("returns 1-based FIFO position among WAITING entries", () => {
    expect(getPosition(entries, "a")).toBe(1);
    expect(getPosition(entries, "b")).toBe(2);
    expect(getPosition(entries, "c")).toBe(3);
  });

  it("returns null for non-waiting entries", () => {
    expect(getPosition(entries, "d")).toBeNull();
    expect(getPosition(entries, "e")).toBeNull();
    expect(getPosition(entries, "missing")).toBeNull();
  });
});

describe("estimateWaitingMinutes", () => {
  it("sums durations of customers ahead", () => {
    expect(estimateWaitingMinutes(entries, "a")).toBe(0);
    expect(estimateWaitingMinutes(entries, "b")).toBe(20);
    expect(estimateWaitingMinutes(entries, "c")).toBe(50);
  });

  it("returns null for non-waiting entries", () => {
    expect(estimateWaitingMinutes(entries, "d")).toBeNull();
  });
});

describe("nextEligible", () => {
  it("picks the lowest sequence WAITING entry", () => {
    expect(nextEligible(entries)?.id).toBe("a");
  });

  it("returns null when nobody is waiting", () => {
    expect(nextEligible(entries.filter((e) => e.status !== "WAITING"))).toBeNull();
  });
});

describe("formatTicketNumber", () => {
  it("zero-pads the sequence number", () => {
    expect(formatTicketNumber(7)).toBe("Q-0007");
    expect(formatTicketNumber(12345)).toBe("Q-12345");
  });
});
