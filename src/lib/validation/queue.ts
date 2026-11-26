import { z } from "zod";

export const joinQueueSchema = z.object({
  serviceId: z.string().uuid("Select a valid service"),
  displayName: z
    .string()
    .trim()
    .min(1, "Enter a display name")
    .max(60, "Display name is too long"),
  idempotencyKey: z.string().uuid().optional(),
});

export const serviceSchema = z.object({
  name: z.string().trim().min(1, "Service name is required").max(120),
  description: z.string().trim().max(500).optional(),
  durationMinutes: z
    .number()
    .int()
    .min(1, "Duration must be at least 1 minute")
    .max(480),
  isActive: z.boolean().default(true),
});

export const businessSchema = z.object({
  name: z.string().trim().min(1, "Business name is required").max(120),
  description: z.string().trim().max(500).optional(),
  category: z.string().trim().max(80).optional(),
  timezone: z.string().max(80).default("Africa/Lagos"),
});

export type JoinQueueInput = z.infer<typeof joinQueueSchema>;
