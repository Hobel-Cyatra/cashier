import { redirect } from '@sveltejs/kit';
import { systemMenu, permitted } from '#lib/admin/menus.js';
import type { LayoutLoad } from './$types';
export const load: LayoutLoad = async ({ url, parent }) => {
  await parent();
  const items = permitted(systemMenu);
  const item = items.find((i) => i.href === url.pathname);
  if (!item && systemMenu.some((i) => i.href === url.pathname))
    redirect(307, items[0]?.href ?? '/');
  return { title: item?.label };
};
