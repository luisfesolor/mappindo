import type { Client } from "pg";
export type ReadinessCheck = { code: string; pass: boolean; detail: string };
export type ReadinessSnapshot = {
  settings: Record<string, boolean> | undefined;
  activeCities: string[];
  activeCategories: string[];
  verifiedAdmins: number;
  legal: { documentKey: string; publicVersion: string | null; revisionLabel: string; effectiveAt: string | Date | null; publishedById: string | null; body: string }[];
  publicPlans: number;
  demoRecords: number;
};
export function configurationChecks(environment: Record<string, string | undefined>): ReadinessCheck[];
export function assessSnapshot(snapshot: ReadinessSnapshot, environment: Record<string, string | undefined>, phase: string): {
  phase: string; readOnly: boolean; automatedChecksPassed: boolean; checks: ReadinessCheck[]; externalValidationRequired: string[];
};
export function collectSnapshot(client: Client): Promise<ReadinessSnapshot>;
