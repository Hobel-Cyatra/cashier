import { getContext } from 'svelte';
import type { Save, Snapshot } from './model.js';

export const cashKey = Symbol('cash');
export type CashContext = { readonly data: Snapshot; readonly busy: boolean; save: Save };
export const useCash = () => getContext<CashContext>(cashKey);
