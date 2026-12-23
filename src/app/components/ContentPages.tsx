import { ArrowLeft, ArrowRight, ExternalLink, Github, TerminalSquare } from 'lucide-react';
import Reveal from './Reveal';
import Markdown from './Markdown';
import { Link, navigate } from '../../lib/router';
import { sections, entries, entriesIn, entryRoute, getSection, backlinksTo, type Entry } from '../../data/entries';
import { projects } from '../../data/projects';
import ProjectArtwork from './ProjectArtwork';

/** `~ / core-dump / articles` breadcrumb where every segment is a link. */
export function PathCrumbs({ path, file }: { path: string; file?: string }) {
  const parts = path.split('/').filter(Boolean);
  return (
    <nav aria-label="Breadcrumb" className="mb-8 font-code text-[13px] text-[var(--silver)] flex flex-wrap items-center gap-x-1">
      <span className="text-[var(--brand-hot)]">banele@dev</span>
      <span>:</span>
      <Link href="/" className="hover:text-white">~</Link>
      {parts.map((p, i) => (
        <span key={i} className="flex items-center gap-x-1">
          <span className="opacity-50">/</span>
          {i === parts.length - 1 && !file ? (
            <span className="text-[var(--mist)]">{p}</span>
          ) : (
            <Link href={'/' + parts.slice(0, i + 1).join('/')} className="hover:text-white">{p}</Link>
          )}
        </span>
      ))}
      {file && (
        <>
          <span className="opacity-50">/</span>
          <span className="text-[var(--mist)]">{file}</span>
        </>
      )}
    </nav>
  );
}

function TerminalHint({ command }: { command: string }) {
  return (
    <button
      type="button"
      onClick={() => navigate('/terminal')}
      className="inline-flex items-center gap-2 font-code text-xs text-[var(--silver)] hover:text-white transition-colors"
    >
      <TerminalSquare size={14} />
      <span>
        or in the terminal: <span className="text-[var(--brand-hot)]">{command}</span>
      </span>
    </button>
  );
}

function formatDate(iso: string) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
}

function EntryRow({ entry }: { entry: Entry }) {
  return (
    <li>
      <Link
        href={entryRoute(entry)}
        className="group grid sm:grid-cols-[8rem_1fr] gap-x-6 gap-y-1 py-5 border-t border-white/[0.08] transition-colors"
      >
        <span className="font-code text-xs text-[var(--silver)] pt-1.5">{formatDate(entry.date)}</span>
        <span>
          <span className="block font-code text-[var(--offwhite)] group-hover:text-[var(--brand-hot)] transition-colors">
            {entry.slug}.md
          </span>
          <span className="block text-lg text-[var(--offwhite)] mt-1">{entry.title}</span>
          <span className="block text-[var(--silver)] mt-1">{entry.summary}</span>
        </span>
      </Link>
    </li>
  );
}

/** Any section directory: /core-dump, /core-dump/articles, /journal … */
export function SectionPage({ path }: { path: string }) {
  const section = getSection(path)!;
  const children = sections.filter((s) => s.path.startsWith(path + '/') && !s.path.slice(path.length + 1).includes('/'));
  const own = entriesIn(path);
  const latest = entries
    .filter((e) => e.section.startsWith(path + '/'))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  return (
    <main className="page-shell">
      <div className="page-container max-w-4xl">
        <Reveal>
          <PathCrumbs path={path} />
          <h1 className="section-title mb-5">{section.title}</h1>
          <p className="section-copy mb-6">{section.description}</p>
          <TerminalHint command={`cd ~/${path}`} />
        </Reveal>

        {children.length > 0 && (
          <div className="mt-14 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {children.map((c) => {
              const count = entries.filter((e) => e.section === c.path || e.section.startsWith(c.path + '/')).length;
              return (
                <Link key={c.path} href={'/' + c.path} className="surface-card group p-5 transition-colors hover:border-[var(--brand-hot)]/50">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-code text-[var(--brand-hot)]">{c.path.split('/').pop()}/</span>
                    <span className="font-code text-xs text-[var(--silver)]">{count} {count === 1 ? 'entry' : 'entries'}</span>
                  </span>
                  <span className="block mt-2 text-[var(--silver)] text-[0.95rem] leading-relaxed">{c.description}</span>
                </Link>
              );
            })}
          </div>
        )}

        {children.length > 0 && latest.length > 0 && (
          <section className="mt-16">
            <h2 className="font-code text-xs uppercase tracking-[0.2em] text-[var(--silver)] mb-2">Latest</h2>
            <ul className="border-b border-white/[0.08]">
              {latest.map((e) => (
                <EntryRow key={e.section + e.slug} entry={e} />
              ))}
            </ul>
          </section>
        )}

        {own.length > 0 ? (
          <ul className="mt-14 border-b border-white/[0.08]">
            {own.map((e) => (
              <EntryRow key={e.slug} entry={e} />
            ))}
          </ul>
        ) : (
          children.length === 0 && (
            <p className="mt-14 font-code text-sm text-[var(--silver)] border-t border-white/[0.08] pt-6">
              (empty: nothing published here yet)
            </p>
          )
        )}
      </div>
    </main>
  );
}

export function EntryPage({ entry }: { entry: Entry }) {
  const route = entryRoute(entry);
  const section = getSection(entry.section)!;
  const related = entriesIn(entry.section).filter((e) => e.slug !== entry.slug).slice(0, 3);
  const backlinks = backlinksTo(route).filter((e) => e.slug !== entry.slug);

  return (
    <main className="page-shell">
      <article className="page-container max-w-3xl">
        <PathCrumbs path={entry.section} file={`${entry.slug}.md`} />
        <header className="mb-12">
          <p className="section-kicker">{section.title}</p>
          <h1 className="font-display text-[clamp(2rem,5vw,3.25rem)] leading-[1.05] tracking-[0.03em] text-[var(--offwhite)]">
            {entry.title}
          </h1>
          <p className="mt-5 text-lg text-[var(--silver)]">{entry.summary}</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 font-code text-xs text-[var(--silver)]">
            <time dateTime={entry.date}>{formatDate(entry.date)}</time>
            {entry.tags.map((tag) => (
              <span key={tag} className="text-[var(--brand-hot)]">#{tag}</span>
            ))}
          </div>
        </header>

        <Markdown source={entry.body} />

        {backlinks.length > 0 && (
          <aside className="mt-16 pt-8 border-t border-white/[0.08]">
            <h2 className="font-code text-xs uppercase tracking-[0.2em] text-[var(--silver)] mb-4">Linked from</h2>
            <ul className="space-y-2">
              {backlinks.map((b) => (
                <li key={b.slug}>
                  <Link href={entryRoute(b)} className="text-link">{b.title}</Link>
                </li>
              ))}
            </ul>
          </aside>
        )}

        {related.length > 0 && (
          <aside className="mt-12 pt-8 border-t border-white/[0.08]">
            <h2 className="font-code text-xs uppercase tracking-[0.2em] text-[var(--silver)] mb-2">More in {section.title}</h2>
            <ul>
              {related.map((e) => (
                <EntryRow key={e.slug} entry={e} />
              ))}
            </ul>
          </aside>
        )}

        <div className="mt-14 flex flex-wrap items-center justify-between gap-4">
          <Link href={'/' + entry.section} className="inline-flex items-center gap-2 text-sm tracking-[0.16em] uppercase text-[var(--mist)] hover:text-white">
            <ArrowLeft size={16} /> cd ..
          </Link>
          <TerminalHint command={`cat ~${route}.md`} />
        </div>
      </article>
    </main>
  );
}

export function ProjectDetailPage({ slug }: { slug: string }) {
  const index = projects.findIndex((p) => p.slug === slug);
  const project = projects[index];
  const next = projects[(index + 1) % projects.length];

  return (
    <main className="page-shell">
      <article className="page-container max-w-4xl">
        <PathCrumbs path={`/projects/${slug}`} file="README.md" />
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <p className="section-kicker mb-0">{project.category}</p>
          <span className={`border px-2.5 py-1 font-code text-[0.62rem] uppercase tracking-[0.14em] ${project.status === 'Completed' ? 'border-white/25 text-white' : project.status === 'Concept' ? 'border-[var(--brand-hot)]/70 text-[#ff8a94]' : 'border-white/30 text-[var(--mist)]'}`}>
            {project.status}
          </span>
        </div>
        <h1 className="section-title mb-6">{project.title}</h1>

        {project.technologies.length > 0 && <div className="flex flex-wrap gap-2 mb-8">
          {project.technologies.map((tech) => (
            <span key={tech} className="font-code text-xs px-2.5 py-1 border border-white/10 text-[#c8c8d0]">
              {tech}
            </span>
          ))}
        </div>}

        <div className="surface-card overflow-hidden mb-10 h-64 sm:h-80 lg:h-[28rem]">
          <ProjectArtwork project={project} featured />
        </div>

        <p className="text-lg leading-relaxed text-[#cfcfd6] max-w-3xl">{project.description}</p>

        <div className="mt-8 flex flex-wrap gap-3">
          {project.liveUrl && (
            <a href={project.liveUrl} target="_blank" rel="noopener noreferrer" className="btn-primary">
              <ExternalLink size={15} /> Live site
            </a>
          )}
          {project.githubUrl && project.githubUrl !== '#' && (
            <a href={project.githubUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost">
              <Github size={15} /> Source
            </a>
          )}
        </div>

        <div className="mt-16 pt-8 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
          <Link href="/projects" className="inline-flex items-center gap-2 text-sm tracking-[0.16em] uppercase text-[var(--mist)] hover:text-white">
            <ArrowLeft size={16} /> All projects
          </Link>
          {next && next.slug !== slug && (
            <Link href={`/projects/${next.slug}`} className="inline-flex items-center gap-2 text-sm tracking-[0.16em] uppercase text-[var(--mist)] hover:text-white">
              {next.title} <ArrowRight size={16} />
            </Link>
          )}
        </div>
      </article>
    </main>
  );
}

export function NotFoundPage({ path }: { path: string }) {
  return (
    <main className="page-shell">
      <div className="page-container max-w-3xl font-code">
        <p className="text-[var(--brand-hot)]">bash: cd: ~{path}: No such file or directory</p>
        <p className="mt-4 text-[var(--silver)]">Nothing lives here. Try one of these:</p>
        <ul className="mt-4 space-y-1">
          {['/', '/projects', '/core-dump', '/contact'].map((p) => (
            <li key={p}>
              <Link href={p} className="text-link">{p === '/' ? '~' : '~' + p}</Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
