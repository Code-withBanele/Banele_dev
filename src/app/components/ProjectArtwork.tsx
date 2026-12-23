import {
  Building2,
  CalendarDays,
  Cloud,
  Code2,
  CreditCard,
  HeartPulse,
  LayoutDashboard,
  Newspaper,
  PackageSearch,
  Shirt,
  ShoppingBag,
  Sparkles,
  Workflow,
} from 'lucide-react';
import type { Project } from '../../data/projects';

const categoryIcons = {
  'Automation & AI': Sparkles,
  'Business websites': Building2,
  'Developer tools': Code2,
  'Digital platforms': LayoutDashboard,
  'Digital publishing': Newspaper,
  'E-commerce': ShoppingBag,
} as const;

const secondaryIcons = [PackageSearch, Workflow, CalendarDays, Cloud, HeartPulse, Shirt, CreditCard];
const layouts = [
  'items-start text-left',
  'items-end text-right',
  'items-center text-center',
];

export default function ProjectArtwork({ project, featured = false }: { project: Project; featured?: boolean }) {
  if (project.image) {
    return (
      <img
        src={project.image}
        alt={`${project.title} preview`}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover"
      />
    );
  }

  const Icon = categoryIcons[project.category as keyof typeof categoryIcons] ?? Code2;
  const AccentIcon = secondaryIcons[project.id % secondaryIcons.length];
  const layout = layouts[project.id % layouts.length];

  return (
    <div
      aria-hidden="true"
      className={`relative flex h-full min-h-48 flex-col justify-between overflow-hidden bg-[#101013] p-5 sm:p-6 ${layout}`}
      style={{
        backgroundImage: `radial-gradient(ellipse at ${20 + ((project.id * 19) % 65)}% ${15 + ((project.id * 13) % 60)}%, rgba(196,69,82,0.22), transparent 44%), linear-gradient(rgba(225,226,239,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(225,226,239,0.045) 1px, transparent 1px)`,
        backgroundSize: 'auto, 28px 28px, 28px 28px',
      }}
    >
      <span className="relative z-10 font-code text-[0.62rem] uppercase tracking-[0.18em] text-[var(--brand-hot)]">
        {project.status} / {project.category}
      </span>
      <div className="relative z-10 flex w-full items-end justify-between gap-4">
        <div className="max-w-[75%]">
          <Icon aria-hidden="true" className={`${featured ? 'mb-5 h-10 w-10' : 'mb-4 h-8 w-8'} text-[var(--offwhite)]`} strokeWidth={1.25} />
          <p className="font-display text-xl uppercase leading-tight tracking-[0.06em] text-[var(--offwhite)] sm:text-2xl">{project.title}</p>
        </div>
        <AccentIcon aria-hidden="true" className="mb-1 h-10 w-10 shrink-0 text-[var(--brand-hot)]/70" strokeWidth={1} />
      </div>
      <span aria-hidden="true" className="absolute bottom-0 left-0 h-1 w-24 bg-[var(--brand-hot)]" />
    </div>
  );
}
