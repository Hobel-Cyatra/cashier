import type { Profile } from '../app.svelte.js';
export type Permission = { code: string; label: string; entity: string; description: string };
export type Role = {
  id: string;
  name: string;
  builtin: boolean;
  manageable: boolean;
  archived: string | null;
  permissions?: string[];
};
export type Account = Profile & {
  id: string;
  owner?: boolean;
  manageable: boolean;
  roles: string[];
  state: 'active' | 'disabled';
};
export type Rule = { kind: string; enabled: boolean; minimum: number };
export type Log = {
  id: string;
  module: string;
  entity: string;
  operation: string;
  actor: string;
  entityId: string;
  notes: string;
  time: string;
};
export type Data = {
  accounts?: Account[];
  permissions?: Permission[];
  roles?: Role[];
  rules?: Rule[];
  entries?: Log[];
};
export type Save = (request: Record<string, unknown>) => Promise<void>;
