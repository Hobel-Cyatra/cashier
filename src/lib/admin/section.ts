import { createContext } from 'svelte';
import type { Data, Save } from './types.js';
export const [getAdminSection, setAdminSection] = createContext<{
  readonly data: Data;
  save: Save;
}>();
