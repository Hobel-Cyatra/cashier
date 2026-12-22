import { app } from './app.svelte.js';

export function sessionRedirect(pathname: string): string | undefined {
  if (app.stage === 'loading') return;
  if (!app.user) {
    const required =
      app.stage === 'owner' ? '/setup/owner' : app.stage === 'store' ? '/setup/store' : '/login';
    return pathname === required ? undefined : required;
  }
  const counterPath = pathname === '/counter' || pathname.startsWith('/counter/');
  if (app.counter && !counterPath) return '/counter';
  if (!app.counter && counterPath) return '/';
  if (pathname === '/login' || pathname.startsWith('/setup/')) return '/';
}
