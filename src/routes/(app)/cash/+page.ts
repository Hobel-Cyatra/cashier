import type { PageLoad } from './$types';
import { firstMenu } from '#lib/cash/menus.js';
export const load: PageLoad = async ({ parent }) => {
  await parent();
  firstMenu(false);
};
