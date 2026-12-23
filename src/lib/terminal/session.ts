/**
 * One terminal session shared by the homepage console and full-screen mode,
 * so cwd, scrollback and history survive switching between them.
 */
import { useSyncExternalStore } from 'react';
import { execute, type Line, type Effect, type ShellState } from './shell';

export type Item =
  | { id: number; kind: 'input'; cwd: string; text: string }
  | { id: number; kind: 'output'; line: Line };

interface Session {
  cwd: string;
  prevCwd: string;
  history: string[];
  theme: 'dark' | 'light';
  items: Item[];
  booted: boolean;
}

const HISTORY_KEY = 'banele.term.history';
const THEME_KEY = 'banele.term.theme';
const MAX_ITEMS = 400;

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

let nextId = 1;
let session: Session = {
  cwd: '/',
  prevCwd: '/',
  history: load<string[]>(HISTORY_KEY, []).slice(-100),
  theme: load<'dark' | 'light'>(THEME_KEY, 'dark'),
  items: [],
  booted: false,
};

const listeners = new Set<() => void>();
function set(patch: Partial<Session>) {
  session = { ...session, ...patch };
  listeners.forEach((l) => l());
}

export function useSession() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => session,
  );
}

function outputs(lines: Line[]): Item[] {
  return lines.map((line) => ({ id: nextId++, kind: 'output', line }));
}

export function print(lines: Line[]) {
  set({ items: [...session.items, ...outputs(lines)].slice(-MAX_ITEMS) });
}

/** Echo the prompt line (used for Ctrl+C and tab listings). */
export function echo(text: string) {
  set({ items: [...session.items, { id: nextId++, kind: 'input', cwd: session.cwd, text }] });
}

/** First-run banner, then an automatic `ls`, like the terminal just booted. */
export function boot() {
  if (session.booted) return;
  session.booted = true;
  print([
    [{ text: 'Welcome to the banele.dev shell.', tone: 'heading' }],
    [
      { text: "Type ", tone: 'muted' },
      { text: 'help', tone: 'accent', run: 'help' },
      { text: " for commands, or click anything in colour.", tone: 'muted' },
    ],
    [{ text: '' }],
  ]);
  run('ls', { fullscreen: false, record: false });
}

/** Run a command line. Returns the side effect (if any) for the UI to apply. */
export function run(text: string, { fullscreen, record = true }: { fullscreen: boolean; record?: boolean }): Effect | undefined {
  const state: ShellState = { ...session, fullscreen };
  const result = execute(text, state);
  const trimmed = text.trim();

  const history =
    record && trimmed && session.history[session.history.length - 1] !== trimmed
      ? [...session.history, trimmed].slice(-100)
      : session.history;
  if (history !== session.history) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch {
      /* private mode */
    }
  }

  const input: Item = { id: nextId++, kind: 'input', cwd: session.cwd, text };
  let items = [...session.items, input, ...outputs(result.lines)];
  let theme = session.theme;

  if (result.effect?.type === 'clear') items = [];
  if (result.effect?.type === 'theme') {
    theme = result.effect.value;
    try {
      localStorage.setItem(THEME_KEY, JSON.stringify(theme));
    } catch {
      /* ignore */
    }
  }

  const cwd = result.cwd ?? session.cwd;
  set({
    items: items.slice(-MAX_ITEMS),
    history,
    theme,
    cwd,
    prevCwd: cwd !== session.cwd ? session.cwd : session.prevCwd,
  });
  return result.effect;
}

export function clearScreen() {
  set({ items: [] });
}
