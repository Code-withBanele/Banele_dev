/**
 * Minimal history-API router. Paths double as terminal paths, so a page at
 * /core-dump/articles is the directory ~/core-dump/articles in the shell.
 */
import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react';

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener('popstate', cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener('popstate', cb);
  };
}

export function normalizePath(path: string) {
  let decoded = path;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    /* malformed escape: use as-is */
  }
  const clean = decoded.replace(/\/+$/, '');
  return clean === '' ? '/' : clean.toLowerCase();
}

function getPath() {
  return normalizePath(window.location.pathname);
}

export function usePath() {
  return useSyncExternalStore(subscribe, getPath, () => '/');
}

export function navigate(to: string, { replace = false } = {}) {
  const [pathname, hash] = to.split('#');
  const target = normalizePath(pathname || window.location.pathname);
  if (target !== getPath()) {
    window.history[replace ? 'replaceState' : 'pushState']({ fromSite: !replace }, '', target + (hash ? `#${hash}` : ''));
    emit();
  }
  if (hash) {
    requestAnimationFrame(() => document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' }));
  } else {
    window.scrollTo({ top: 0 });
  }
}

/** <a> that navigates client-side but still works as a real link. */
export function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (/^(https?:|mailto:)/.test(href)) return;
    e.preventDefault();
    navigate(href);
  };
  return <a href={href} onClick={handle} {...rest} />;
}
