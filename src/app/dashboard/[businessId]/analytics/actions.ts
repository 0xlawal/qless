"use server";

import { apiServer } from "@/lib/api-server";

export interface AnalyticsData {
  days: {
    date: string;
    label: string;
    served: number;
    cancelled: number;
    skipped: number;
    avgWaitMin: number | null;
  }[];
  peakHours: { hour: string; arrivals: number }[];
  services: { name: string; count: number; avgServiceMin: number | null }[];
  totals: {
    served: number;
    cancelled: number;
    skipped: number;
    avgWaitMin: number | null;
    walkIns: number;
    appointments: number;
  };
}

/** Last 14 days of real operational data. Empty days included (zeros). */
export async function getAnalytics(
  businessId: string,
): Promise<AnalyticsData | null> {
  try {
    return await apiServer<AnalyticsData>(
      `/api/businesses/${businessId}/analytics`,
    );
  } catch {
    return null;
  }
}
