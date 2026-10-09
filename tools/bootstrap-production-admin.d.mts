import type { Client } from "pg";
export function bootstrapProductionAdmin(client: Client, options: { email: string; name: string; apply?: boolean }): Promise<{
  applied: boolean; emailVerified: boolean; sessionsCreated: number; operationsOpened: boolean; next: string;
}>;
