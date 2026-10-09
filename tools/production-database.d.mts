import type { Client } from "pg";
export function productionDatabaseUrl(environment?: Record<string, string | undefined>): string;
export function applyRequested(args?: string[]): boolean;
export function isMain(url: string): boolean;
export function runProductionTool(work: (client: Client) => Promise<void>): Promise<void>;
export function assertNoOperationalData(client: Client): Promise<void>;
