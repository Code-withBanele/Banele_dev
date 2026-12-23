import { useMemo, useState } from 'react';
import Reveal from './Reveal';
import ProjectCard from './ProjectCard';
import { projects, type ProjectStatus } from '../../data/projects';
import { SkeletonProjectGrid } from '../../components/SkeletonLoader';

const filters: Array<'All' | ProjectStatus> = ['All', 'Completed', 'Concept', 'Experiment'];

interface ProjectsPageProps {
  isLoading?: boolean;
}

export default function ProjectsPage({ isLoading = false }: ProjectsPageProps) {
  const [activeFilter, setActiveFilter] = useState<(typeof filters)[number]>('All');
  const visibleProjects = useMemo(() => {
    const filtered = activeFilter === 'All' ? projects : projects.filter((project) => project.status === activeFilter);
    return [...filtered].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }, [activeFilter]);

  return (
    <div className="page-shell">
      <div className="page-container">
        <Reveal className="mb-14 max-w-2xl">
          <p className="section-kicker">Archive</p>
          <h1 className="section-title mb-4">Projects / Field notes</h1>
          <p className="section-copy">
            A digital archive of completed builds, proposed directions and technical experiments. Every project is labelled by status.
          </p>
        </Reveal>

        <div className="mb-8 flex flex-wrap items-center gap-2" role="group" aria-label="Filter projects by status">
          {filters.map((filter) => {
            const count = filter === 'All' ? projects.length : projects.filter((project) => project.status === filter).length;
            const active = activeFilter === filter;
            return (
              <button
                key={filter}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveFilter(filter)}
                className={`border px-3 py-2 font-code text-xs uppercase tracking-[0.12em] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-hot)] ${active ? 'border-[var(--brand-hot)] bg-[var(--brand-dim)] text-white' : 'border-white/10 text-[var(--silver)] hover:border-white/25 hover:text-white'}`}
              >
                {filter} <span className="ml-1 text-[var(--brand-hot)]">{String(count).padStart(2, '0')}</span>
              </button>
            );
          })}
          <span className="ml-auto font-code text-xs text-[var(--silver)]" aria-live="polite">
            Showing {visibleProjects.length} {visibleProjects.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {isLoading ? (
          <SkeletonProjectGrid count={3} />
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {visibleProjects.map((project, index) => (
              <div key={project.id} className={project.featured ? 'md:col-span-2 lg:col-span-2' : undefined}>
                <ProjectCard project={project} index={index} variant={project.featured ? 'featured' : 'card'} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
