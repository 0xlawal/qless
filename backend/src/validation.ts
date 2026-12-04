import { z } from "zod";

export const joinQueueSchema = z.object({
  serviceId: z.string().uuid("Select a valid service"),
  displayName: z.string().trim().min(1, "Enter a display name").max(60),
  idempotencyKey: z.string().uuid().optional(),
});

export const serviceSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional(),
  durationMinutes: z.number().int().min(1).max(480),
  isActive: z.boolean().default(true),
});

export const businessSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional(),
  category: z.string().trim().max(80).optional(),
  timezone: z.string().max(80).default("Africa/Lagos"),
});

export const transitionSchema = z.object({
  status: z.enum(["WAITING", "CALLED", "SERVING", "COMPLETED", "SKIPPED", "CANCELLED"]),
});

export const appointmentUpdateSchema = z.object({
  status: z.enum(["COMPLETED", "CANCELLED", "NOSHOW"]),
});

export const hoursSchema = z.object({
  hours: z.array(
    z.object({
      day_of_week: z.number().int().min(0).max(6),
      open_time: z.string().regex(/^\d{2}:\d{2}/),
      close_time: z.string().regex(/^\d{2}:\d{2}/),
      is_closed: z.boolean(),
    }),
  ).length(7),
});

export const inviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(["staff", "manager"]),
});
