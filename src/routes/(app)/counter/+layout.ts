import type { LayoutLoad } from './$types';
import { currentMenu, firstMenu } from '#lib/cash/menus.js';

export const load: LayoutLoad = async ({ parent, url, params }) => {
  await parent();
  if (url.pathname.replace(/\/$/, '') === '/counter') return { title: 'Kas Cepat' };
  const item = currentMenu(true, url.pathname, params.kind);
  if (!item) firstMenu(true);
  return { title: item!.label.split(' · ')[0]! };
};
