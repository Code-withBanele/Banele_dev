/**
 * Content model for everything written on banele.dev.
 *
 * Each section's `path` is BOTH its URL and its directory in the terminal's
 * virtual filesystem, so `/core-dump/articles` is `~/core-dump/articles`.
 * An entry lives at `/<section>/<slug>` and shows up in the terminal as
 * `<slug>.md` inside its section directory.
 *
 * To publish something: add an object to `entries`. That's it. The page,
 * the terminal listing, tab-completion, `tree`, related links and backlinks
 * are all derived from this file.
 */

export interface Section {
  /** URL path without leading slash, e.g. 'core-dump/articles' */
  path: string;
  title: string;
  description: string;
}

export interface Entry {
  slug: string;
  /** Must match a Section.path */
  section: string;
  title: string;
  summary: string;
  /** ISO date, e.g. '2026-12-09' */
  date: string;
  tags: string[];
  /**
   * Markdown-ish body. Supported: # headings, paragraphs, - lists,
   * > quotes, ```lang code fences, `inline code`, **bold**, [links](/path).
   * Internal links to other entries automatically create backlinks.
   */
  body: string;
}

export const sections: Section[] = [
  {
    path: 'core-dump',
    title: 'Core Dump',
    description:
      'An unfiltered engineering notebook. What I am building, breaking, learning and thinking about, written down before it gets polished away.',
  },
  {
    path: 'core-dump/articles',
    title: 'Articles',
    description: 'Long-form writing on the things I build and the ideas behind them.',
  },
  {
    path: 'core-dump/build-logs',
    title: 'Build Logs',
    description: 'Running notes from inside a build: decisions, dead ends and fixes.',
  },
  {
    path: 'core-dump/thoughts',
    title: 'Thoughts',
    description: 'Short opinions and half-formed ideas about software and the web.',
  },
  {
    path: 'core-dump/snippets',
    title: 'Snippets',
    description: 'Small pieces of code worth keeping.',
  },
  {
    path: 'core-dump/resources',
    title: 'Resources',
    description: 'Tools, docs and references I keep coming back to.',
  },
  {
    path: 'case-studies',
    title: 'Case Studies',
    description: 'Deep dives into client and personal projects: the problem, the approach and the outcome.',
  },
  {
    path: 'journal',
    title: 'Journal',
    description: 'Personal entries on the journey of becoming a developer.',
  },
  {
    path: 'field-notes',
    title: 'Field Notes',
    description: 'Quick observations captured while working.',
  },
  {
    path: 'lab',
    title: 'Lab',
    description: 'Experiments, prototypes and things that may never ship.',
  },
];

export const entries: Entry[] = [
  {
    slug: 'building-the-terminal',
    section: 'core-dump/build-logs',
    title: 'Building the banele.dev terminal',
    summary: 'How the site turned into a navigable shell without ever running a real command.',
    date: '2026-12-09',
    tags: ['react', 'typescript', 'ux'],
    body: `
The homepage now has a working terminal. You can \`ls\`, \`cd\` around, \`cat\` files and \`open\` pages. None of it touches a real operating system.

# A virtual filesystem

Every directory and file you see in the shell is generated from the site's content model. Projects come from the projects data file, and everything in Core Dump comes from a single list of entries. A node looks roughly like this:

\`\`\`ts
interface VNode {
  name: string;
  type: 'directory' | 'file';
  path: string;      // '/core-dump/build-logs'
  route?: string;    // the page it opens
  content?: string;  // text printed by cat
  children?: VNode[];
}
\`\`\`

The interpreter only resolves commands against that tree. There is no \`eval\`, no server shell, and nothing to escape from.

# The URL is the path

A page's URL and its location in the terminal are the same thing. \`~/core-dump/build-logs/building-the-terminal.md\` lives at \`/core-dump/build-logs/building-the-terminal\`. That keeps the mental model tiny: if you can see it in the shell, you can link to it.

# Details that make it feel real

- Command history with the up and down arrows
- Tab completion for commands and paths
- "Did you mean" suggestions for typos
- A prompt that shows where you are
- Clickable output for people who would rather not type

Try it: go back to the [Core Dump](/core-dump) and type \`tree\`.
`,
  },
];

export function getSection(path: string) {
  return sections.find((s) => s.path === path);
}

export function entriesIn(sectionPath: string) {
  return entries
    .filter((e) => e.section === sectionPath)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function entryRoute(entry: Entry) {
  return `/${entry.section}/${entry.slug}`;
}

/** Entries whose body links to `route`. */
export function backlinksTo(route: string) {
  return entries.filter((e) => e.body.includes(`](${route})`));
}
