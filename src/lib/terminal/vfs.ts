/**
 * Read-only virtual filesystem generated from the site's content model.
 * The terminal resolves every command against this tree and nothing else.
 */
import { projects } from '../../data/projects';
import { sections, entries, entryRoute } from '../../data/entries';
import { contactConfig } from '../../data/contact';

export interface VNode {
  name: string;
  type: 'directory' | 'file';
  /** Absolute path in the shell, '/' is ~ */
  path: string;
  /** Page this node opens with `open` (or `cat` when it has no inline content) */
  route?: string;
  /** Text printed by `cat` */
  content?: string;
  description?: string;
  children?: VNode[];
}

export const README = `banele.dev: a personal developer environment.

Everything on this site is a directory or a file. Move around with cd,
look with ls and tree, read with cat, and open pages with open.

  projects/       things I have built
  core-dump/      my engineering notebook
  case-studies/   project deep dives
  journal/        the developer journey
  field-notes/    quick observations
  lab/            experiments

Type 'help' for every command. Prefer clicking? Everything printed in
colour below can be clicked.`;

export const ABOUT = `# about.md

Hey, I'm Banele Mjayezi, a software and web developer based in
${contactConfig.location}.

I'm studying software development and building for clients on the side:
websites, ecommerce platforms, CMS-driven sites and full-stack apps.

Stack: React · TypeScript · JavaScript · Node.js · Tailwind · WordPress
Philosophy: Think. Build. Ship.`;

export const CONTACT = `# contact.md

email     ${contactConfig.email}
location  ${contactConfig.location}
github    github.com/Code-withBanele

Run 'open contact.md' for the contact form.`;

function file(path: string, extra: Partial<VNode>): VNode {
  return { name: path.split('/').pop()!, type: 'file', path, ...extra };
}

function dir(path: string, children: VNode[], extra: Partial<VNode> = {}): VNode {
  return {
    name: path === '/' ? '~' : path.split('/').pop()!,
    type: 'directory',
    path,
    children,
    ...extra,
  };
}

function sortNodes(nodes: VNode[]) {
  return nodes.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

function buildSection(path: string): VNode {
  const section = sections.find((s) => s.path === path)!;
  const childSections = sections
    .filter((s) => s.path.startsWith(path + '/') && !s.path.slice(path.length + 1).includes('/'))
    .map((s) => buildSection(s.path));
  const files = entries
    .filter((e) => e.section === path)
    .map((e) =>
      file(`/${e.section}/${e.slug}.md`, {
        route: entryRoute(e),
        description: e.summary,
      }),
    );
  return dir(`/${path}`, sortNodes([...childSections, ...files]), {
    route: `/${path}`,
    description: section.description,
  });
}

function buildTree(): VNode {
  const projectDirs = projects.map((p) =>
    dir(
      `/projects/${p.slug}`,
      [file(`/projects/${p.slug}/README.md`, { route: `/projects/${p.slug}`, description: p.title })],
      { route: `/projects/${p.slug}`, description: p.title },
    ),
  );

  const topSections = sections.filter((s) => !s.path.includes('/')).map((s) => buildSection(s.path));

  return dir(
    '/',
    sortNodes([
      dir('/projects', projectDirs, { route: '/projects', description: 'Things I have built' }),
      ...topSections,
      file('/README.md', { content: README }),
      file('/about.md', { content: ABOUT }),
      file('/contact.md', { content: CONTACT, route: '/contact' }),
    ]),
    { route: '/' },
  );
}

export const root = buildTree();

const byPath = new Map<string, VNode>();
const byRoute = new Map<string, VNode>();
(function index(node: VNode) {
  byPath.set(node.path, node);
  // Prefer directories (and entry files) as the canonical node for a route.
  if (node.route && !byRoute.has(node.route)) byRoute.set(node.route, node);
  node.children?.forEach(index);
})(root);

export const HOME = '/home/banele';

export function getNode(path: string) {
  return byPath.get(path);
}

/** Find the filesystem node behind a URL, used to render pages for any route. */
export function nodeForRoute(route: string) {
  return byRoute.get(route);
}

/** Resolve `arg` relative to `cwd` into a normalised absolute path ('/' is ~). */
export function resolvePath(cwd: string, arg = ''): string {
  let input = arg.trim();
  if (input.startsWith(HOME)) input = input.slice(HOME.length) || '/';

  let parts: string[];
  if (input === '' || input === '~') return '/';
  if (input.startsWith('~/')) parts = input.slice(2).split('/');
  else if (input.startsWith('/')) parts = input.slice(1).split('/');
  else parts = [...cwd.split('/'), ...input.split('/')];

  const out: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return '/' + out.join('/');
}

/** '/core-dump' -> '~/core-dump' */
export function displayPath(path: string) {
  return path === '/' ? '~' : '~' + path;
}

export function parentPath(path: string) {
  return resolvePath(path, '..');
}
