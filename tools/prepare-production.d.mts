import type { Client } from "pg";
export const legalKeys: string[];
export function prepareProduction(client: Client, options?: { apply?: boolean }): Promise<{ applied: boolean; eligibleNewDatabase: boolean; plan: string }>;
