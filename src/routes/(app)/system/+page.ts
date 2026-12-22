import { redirect } from '@sveltejs/kit';
import { systemMenu, permitted } from '#lib/admin/menus.js';
import type { PageLoad } from './$types';
export const load: PageLoad = async ({ parent }) => {
  await parent();
  redirect(307, permitted(systemMenu)[0]?.href ?? '/');
};
