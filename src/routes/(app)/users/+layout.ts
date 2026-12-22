import { redirect } from '@sveltejs/kit';
import { userMenu, permitted } from '#lib/admin/menus.js';
import type { LayoutLoad } from './$types';
export const load: LayoutLoad = async ({ url, parent }) => {
  await parent();
  const items = permitted(userMenu);
  const item = items.find((i) => i.href === url.pathname);
  if (!item && userMenu.some((i) => i.href === url.pathname)) redirect(307, items[0]?.href ?? '/');
  return { title: item?.label };
};
