import { ArrowUpRight, Check } from 'lucide-react';
import Reveal from './Reveal';
import { websitePackages } from '../../data/packages';
import { getWhatsAppHref } from '../../data/contact';

export default function PackagesSection() {
  const whatsappBase = getWhatsAppHref();

  return (
    <section id="packages" aria-labelledby="packages-heading" className="mb-[var(--section-y)] border-t border-white/[0.08] pt-16 scroll-mt-28">
      <Reveal className="mb-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="section-kicker">Digital infrastructure / 01—06</p>
          <h2 id="packages-heading" className="section-title">Choose your next move.</h2>
        </div>
        <p className="section-copy lg:max-w-sm lg:text-right">
          Practical digital solutions for African businesses, from your first landing page to a system built around the way you work.
        </p>
      </Reveal>

      <div className="grid grid-cols-1 gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-2 xl:grid-cols-3">
        {websitePackages.map((item, index) => {
          const message = `Hi, I'd like to discuss the ${item.name} package for my business.`;
          const href = whatsappBase
            ? `${whatsappBase.split('?')[0]}?text=${encodeURIComponent(message)}`
            : '/contact';

          return (
            <article key={item.name} className={`package-card group relative flex min-h-[19rem] flex-col bg-[var(--void)] p-5 sm:p-6 ${item.commerce ? 'package-commerce border-t-2 border-t-[var(--brand-hot)]' : ''}`}>
              <div className="mb-8 flex items-center justify-between gap-3">
                <p className="font-code text-[0.65rem] tracking-[0.16em] text-[var(--silver)]">{String(index + 1).padStart(2, '0')} / SOLUTION</p>
                {item.commerce && <span className="border border-[var(--brand-hot)]/60 px-2 py-1 font-code text-[0.6rem] uppercase tracking-[0.12em] text-[var(--brand-hot)]">Commerce / {item.name === 'Commerce Starter' ? 'Tier 01' : 'Tier 02'}</span>}
              </div>
              <h3 className="font-display text-2xl uppercase leading-tight tracking-[0.06em] text-[var(--offwhite)]">{item.name}</h3>
              <p className="mt-3 min-h-[5.25rem] text-sm leading-relaxed text-[var(--silver)]">{item.description}</p>
              {item.catalogue && <p className="mb-4 mt-2 inline-flex items-center gap-2 font-code text-xs text-[var(--mist)]"><Check size={14} className="text-[var(--brand-hot)]" aria-hidden="true" />{item.catalogue}</p>}
              <div className="mt-auto border-t border-white/10 pt-5">
                <p className="mb-4 font-display text-xl tracking-[0.03em] text-white">{item.price}</p>
                <a href={href} target={whatsappBase ? '_blank' : undefined} rel={whatsappBase ? 'noopener noreferrer' : undefined} className="btn-ghost w-full justify-between text-left" aria-label={`${item.cta}: ${item.name} package`}>
                  {item.cta}<ArrowUpRight size={16} aria-hidden="true" />
                </a>
              </div>
            </article>
          );
        })}
      </div>

      <div className="mt-5 grid gap-4 border border-white/10 bg-white/[0.025] p-5 sm:grid-cols-2 sm:p-6">
        <div>
          <p className="mb-2 font-display text-sm uppercase tracking-[0.14em] text-white">Included with every package</p>
          <ul className="space-y-1 text-sm text-[var(--silver)]">
            <li>.co.za domain registration for the first year</li>
            <li>Website hosting for the first three months</li>
          </ul>
        </div>
        <p className="self-end text-sm leading-relaxed text-[var(--silver)] sm:text-right">After the included three-month hosting period, clients are responsible for their ongoing hosting costs.</p>
      </div>
    </section>
  );
}
