import { redirect } from '@sveltejs/kit';
import { personalMenu, permitted } from '#lib/admin/menus.js';
import type { LayoutLoad } from './$types';
export const load: LayoutLoad = async ({ url, parent }) => {
  await parent();
  const items = permitted(personalMenu);
  const item = items.find((i) => i.href === url.pathname);
  if (!item && personalMenu.some((i) => i.href === url.pathname))
    redirect(307, items[0]?.href ?? '/');
  return { title: item?.label };
};
