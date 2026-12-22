import type { LayoutLoad } from './$types';
import { currentMenu, firstMenu } from '#lib/cash/menus.js';

export const load: LayoutLoad = async ({ parent, url }) => {
  await parent();
  if (url.pathname.replace(/\/$/, '') === '/cash') return { title: 'Kas' };
  const item = currentMenu(false, url.pathname);
  if (!item) firstMenu(false);
  return { title: item!.label.split(' · ')[0]! };
};
