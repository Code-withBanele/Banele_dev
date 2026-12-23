/**
 * A tiny command interpreter for the banele.dev terminal.
 *
 * It is deliberately NOT a shell: commands are looked up in a fixed table and
 * paths are resolved against the virtual filesystem in ./vfs. Nothing typed
 * here is ever evaluated or sent anywhere.
 */
import { VNode, getNode, resolvePath, displayPath, HOME } from './vfs';
import { contactConfig } from '../../data/contact';

export type Tone = 'dir' | 'file' | 'error' | 'muted' | 'accent' | 'heading' | 'ok';

export interface Span {
  text: string;
  tone?: Tone;
  /** Clicking the span runs this command */
  run?: string;
  /** External link */
  href?: string;
}
export type Line = Span[];

export type Effect =
  | { type: 'navigate'; to: string }
  | { type: 'clear' }
  | { type: 'theme'; value: 'dark' | 'light' }
  | { type: 'exit' }
  | { type: 'fullscreen' };

export interface ShellState {
  cwd: string;
  prevCwd: string;
  history: string[];
  theme: 'dark' | 'light';
  fullscreen: boolean;
}

export interface Result {
  lines: Line[];
  cwd?: string;
  effect?: Effect;
}

const t = (text: string, tone?: Tone, extra: Partial<Span> = {}): Span => ({ text, tone, ...extra });
const line = (...spans: (Span | string)[]): Line => spans.map((s) => (typeof s === 'string' ? { text: s } : s));
const err = (text: string): Result => ({ lines: [line(t(text, 'error'))] });

interface Command {
  usage: string;
  summary: string;
  run: (args: string[], state: ShellState) => Result;
}

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

/** Clickable name for a node, as shown by ls / tree. */
export function nodeSpan(node: VNode): Span {
  if (node.type === 'directory') {
    return t(node.name + '/', 'dir', { run: `cd ${displayPath(node.path)}` });
  }
  return t(node.name, 'file', { run: `cat ${displayPath(node.path)}` });
}

function distance(a: string, b: string) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  return dp[a.length][b.length];
}

/** Closest candidates to `input`, best first. */
export function suggest(input: string, candidates: string[], max = 3) {
  const needle = input.toLowerCase();
  return candidates
    .map((c) => {
      const hay = c.toLowerCase();
      const score = hay.startsWith(needle) || hay.includes(needle) ? 0 : distance(needle, hay);
      return { c, score };
    })
    .filter(({ c, score }) => score <= Math.max(2, Math.floor(c.length / 2)))
    .sort((a, b) => a.score - b.score)
    .slice(0, max)
    .map(({ c }) => c);
}

function missing(cmd: string, arg: string, state: ShellState, kind: 'directory' | 'file'): Result {
  // Suggest siblings in the directory the user was looking in.
  const slash = arg.lastIndexOf('/');
  const parentArg = slash >= 0 ? arg.slice(0, slash) || '/' : '.';
  const leaf = slash >= 0 ? arg.slice(slash + 1) : arg;
  const parent = getNode(resolvePath(state.cwd, parentArg));
  const pool = (parent?.children ?? []).filter((n) => kind === 'file' || n.type === 'directory');
  let picks = suggest(leaf, pool.map((n) => n.name));
  if (picks.length === 0) picks = pool.slice(0, 3).map((n) => n.name);

  const lines: Line[] = [line(t(`bash: ${cmd}: ${arg}: No such ${kind === 'directory' ? 'directory' : 'file or directory'}`, 'error'))];
  if (picks.length) {
    lines.push(line(''), line(t('Did you mean:', 'muted')));
    for (const name of picks) {
      const node = pool.find((n) => n.name === name)!;
      lines.push(line('  ', nodeSpan(node)));
    }
  }
  return { lines };
}

function renderTree(node: VNode, prefix = '', depth = 0, maxDepth = 3): Line[] {
  const kids = node.children ?? [];
  const out: Line[] = [];
  kids.forEach((child, i) => {
    const last = i === kids.length - 1;
    out.push(line(t(prefix + (last ? '└── ' : '├── '), 'muted'), nodeSpan(child)));
    if (child.type === 'directory' && depth + 1 < maxDepth) {
      out.push(...renderTree(child, prefix + (last ? '    ' : '│   '), depth + 1, maxDepth));
    }
  });
  return out;
}

function textToLines(text: string): Line[] {
  return text.split('\n').map((l) => {
    if (l.startsWith('# ')) return line(t(l, 'heading'));
    const m = l.match(/^(\s*)(\S+\/)(\s+.*)$/); // "  projects/   things…" rows in README
    if (m) {
      const node = getNode(resolvePath('/', m[2]));
      if (node) return line(m[1], nodeSpan(node), t(m[3], 'muted'));
    }
    return line(l);
  });
}

/* ------------------------------------------------------------------ */
/* commands                                                            */
/* ------------------------------------------------------------------ */

export const commands: Record<string, Command> = {
  help: {
    usage: 'help',
    summary: 'List available commands',
    run: () => {
      const rows = Object.entries(commands).filter(([name]) => !HIDDEN.includes(name));
      const width = Math.max(...rows.map(([, c]) => c.usage.length)) + 3;
      return {
        lines: [
          line(t('Available commands', 'heading')),
          line(''),
          ...rows.map(([name, c]) =>
            line(
              t(c.usage, 'accent', { run: name === 'help' || c.usage.includes('<') ? undefined : name }),
              ' '.repeat(width - c.usage.length),
              t(c.summary, 'muted'),
            ),
          ),
          line(''),
          line(t('Tab completes · ↑/↓ history · Ctrl+L clears · Esc leaves full screen', 'muted')),
        ],
      };
    },
  },

  ls: {
    usage: 'ls [path]',
    summary: 'List directory contents',
    run: ([arg], state) => {
      const path = resolvePath(state.cwd, arg ?? '.');
      const node = getNode(path);
      if (!node) return missing('ls', arg!, state, 'file');
      if (node.type === 'file') return { lines: [line(nodeSpan(node))] };
      if (!node.children?.length) {
        return { lines: [line(t('(empty: nothing published here yet)', 'muted'))] };
      }
      return { lines: node.children.map((c) => line(nodeSpan(c))) };
    },
  },

  pwd: {
    usage: 'pwd',
    summary: 'Show current location',
    run: (_, state) => ({ lines: [line(HOME + (state.cwd === '/' ? '' : state.cwd))] }),
  },

  cd: {
    usage: 'cd <dir>',
    summary: 'Change directory (.. goes up, ~ goes home)',
    run: ([arg], state) => {
      if (!arg || arg === '~') return { lines: [], cwd: '/' };
      if (arg === '-') return { lines: [line(displayPath(state.prevCwd))], cwd: state.prevCwd };
      const path = resolvePath(state.cwd, arg);
      const node = getNode(path);
      if (!node) return missing('cd', arg, state, 'directory');
      if (node.type !== 'directory') return err(`bash: cd: ${arg}: Not a directory. Try 'cat ${arg}'`);
      const lines: Line[] = [];
      if (node.description && path !== '/') lines.push(line(t(node.description, 'muted')));
      return { lines, cwd: path };
    },
  },

  cat: {
    usage: 'cat <file>',
    summary: 'Read a file (articles and READMEs open their page)',
    run: ([arg], state) => {
      if (!arg) return err('usage: cat <file>');
      const node = getNode(resolvePath(state.cwd, arg));
      if (!node) return missing('cat', arg, state, 'file');
      if (node.type === 'directory') return err(`cat: ${arg}: Is a directory. Try 'cd ${arg}' or 'open ${arg}'`);
      if (node.content) return { lines: textToLines(node.content) };
      if (node.route) {
        return {
          lines: [line(t('opening ', 'muted'), t(displayPath(node.path), 'ok'), t(' …', 'muted'))],
          effect: { type: 'navigate', to: node.route },
        };
      }
      return err(`cat: ${arg}: empty file`);
    },
  },

  open: {
    usage: 'open [path]',
    summary: 'Open the page for a directory or file',
    run: ([arg], state) => {
      const target = arg ?? '.';
      const node = getNode(resolvePath(state.cwd, target));
      if (!node) return missing('open', target, state, 'file');
      if (!node.route) return err(`open: ${target}: has no page. Try 'cat ${target}'`);
      return {
        lines: [line(t('opening ', 'muted'), t(displayPath(node.path), 'ok'), t(' …', 'muted'))],
        effect: { type: 'navigate', to: node.route },
      };
    },
  },

  tree: {
    usage: 'tree [path]',
    summary: 'Show the content hierarchy',
    run: ([arg], state) => {
      const node = getNode(resolvePath(state.cwd, arg ?? '.'));
      if (!node) return missing('tree', arg!, state, 'directory');
      if (node.type === 'file') return { lines: [line(nodeSpan(node))] };
      return { lines: [line(t(displayPath(node.path), 'dir')), ...renderTree(node)] };
    },
  },

  whoami: {
    usage: 'whoami',
    summary: 'Display my developer profile',
    run: () => ({
      lines: [
        line(t('banele', 'heading'), t('  Banele Mjayezi', 'muted')),
        line(t('role      ', 'muted'), 'Software & web developer'),
        line(t('location  ', 'muted'), contactConfig.location),
        line(t('stack     ', 'muted'), 'React · TypeScript · Node.js · Tailwind · WordPress'),
        line(t('motto     ', 'muted'), 'Think. Build. Ship.'),
        line(t('github    ', 'muted'), t('github.com/Code-withBanele', 'accent', { href: 'https://github.com/Code-withBanele' })),
        line(t('email     ', 'muted'), t(contactConfig.email, 'accent', { href: `mailto:${contactConfig.email}` })),
      ],
    }),
  },

  theme: {
    usage: 'theme <dark|light>',
    summary: 'Switch the terminal theme',
    run: ([arg], state) => {
      if (arg !== 'dark' && arg !== 'light') {
        return { lines: [line(t(`current theme: ${state.theme}`, 'muted')), line(t('usage: theme dark | theme light', 'muted'))] };
      }
      return { lines: [line(t(`theme set to ${arg}`, 'ok'))], effect: { type: 'theme', value: arg } };
    },
  },

  history: {
    usage: 'history',
    summary: 'Show commands you have run',
    run: (_, state) => ({
      lines: state.history.length
        ? state.history.map((h, i) => line(t(String(i + 1).padStart(4) + '  ', 'muted'), t(h, undefined, { run: h })))
        : [line(t('(no history yet)', 'muted'))],
    }),
  },

  clear: {
    usage: 'clear',
    summary: 'Clear the screen',
    run: () => ({ lines: [], effect: { type: 'clear' } }),
  },

  fullscreen: {
    usage: 'fullscreen',
    summary: 'Enter full-screen terminal mode',
    run: (_, state) =>
      state.fullscreen
        ? { lines: [line(t('already in full screen. Type exit to leave.', 'muted'))] }
        : { lines: [], effect: { type: 'fullscreen' } },
  },

  exit: {
    usage: 'exit',
    summary: 'Leave the terminal and return home',
    run: (_, state) =>
      state.fullscreen
        ? { lines: [line(t('logout', 'muted'))], effect: { type: 'exit' } }
        : { lines: [line(t("you're already home. Scroll down to browse visually, or type 'fullscreen'.", 'muted'))] },
  },

  // Hidden extras
  sudo: {
    usage: 'sudo',
    summary: '',
    run: () => err('banele is not in the sudoers file. This incident will be reported.'),
  },
  rm: {
    usage: 'rm',
    summary: '',
    run: () => err('rm: read-only filesystem. Nice try.'),
  },
};

const HIDDEN = ['sudo', 'rm'];
export const commandNames = Object.keys(commands).filter((c) => !HIDDEN.includes(c));

/* ------------------------------------------------------------------ */
/* entry points                                                        */
/* ------------------------------------------------------------------ */

export function tokenize(input: string) {
  return input.trim().split(/\s+/).filter(Boolean);
}

export function execute(input: string, state: ShellState): Result {
  const [name, ...args] = tokenize(input);
  if (!name) return { lines: [] };
  const cmd = commands[name.toLowerCase()];
  if (!cmd) {
    const picks = suggest(name, commandNames);
    const lines: Line[] = [line(t(`bash: ${name}: command not found`, 'error'))];
    if (picks.length) {
      lines.push(line(t('Did you mean: ', 'muted'), ...picks.flatMap((p, i) => [
        ...(i ? [t(', ', 'muted')] : []),
        t(p, 'accent', { run: p }),
      ])));
    } else {
      lines.push(line(t("Type 'help' to see available commands.", 'muted')));
    }
    return { lines };
  }
  return cmd.run(args, state);
}

/**
 * Tab completion. Returns the new input value and, when ambiguous, the
 * options to print.
 */
export function complete(input: string, cwd: string): { value: string; options?: string[] } {
  const endsWithSpace = /\s$/.test(input);
  const tokens = tokenize(input);

  if (tokens.length === 0 || (tokens.length === 1 && !endsWithSpace)) {
    const partial = tokens[0] ?? '';
    const matches = commandNames.filter((c) => c.startsWith(partial));
    if (matches.length === 1) return { value: matches[0] + ' ' };
    return { value: commonPrefix(matches, partial), options: matches.length > 1 ? matches : undefined };
  }

  const cmd = tokens[0];
  const partial = endsWithSpace ? '' : tokens[tokens.length - 1];
  const head = endsWithSpace ? input : input.slice(0, input.length - partial.length);

  if (cmd === 'theme') {
    const matches = ['dark', 'light'].filter((o) => o.startsWith(partial));
    if (matches.length === 1) return { value: head + matches[0] };
    return { value: input, options: matches.length > 1 ? matches : undefined };
  }

  const slash = partial.lastIndexOf('/');
  const dirPart = slash >= 0 ? partial.slice(0, slash + 1) : '';
  const namePart = slash >= 0 ? partial.slice(slash + 1) : partial;
  const parent = getNode(resolvePath(cwd, dirPart || '.'));
  if (!parent?.children) return { value: input };

  const dirsOnly = cmd === 'cd';
  const matches = parent.children.filter(
    (n) => n.name.toLowerCase().startsWith(namePart.toLowerCase()) && (!dirsOnly || n.type === 'directory'),
  );
  if (matches.length === 0) return { value: input };
  if (matches.length === 1) {
    const m = matches[0];
    return { value: head + dirPart + m.name + (m.type === 'directory' ? '/' : ' ') };
  }
  const names = matches.map((m) => m.name + (m.type === 'directory' ? '/' : ''));
  return {
    value: head + dirPart + commonPrefix(matches.map((m) => m.name), namePart),
    options: names,
  };
}

function commonPrefix(words: string[], fallback: string) {
  if (words.length === 0) return fallback;
  let prefix = words[0];
  for (const w of words) while (!w.startsWith(prefix)) prefix = prefix.slice(0, -1);
  return prefix.length > fallback.length ? prefix : fallback;
}
