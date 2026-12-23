import { useLayoutEffect, useRef, useState } from 'react';
import { Menu, X, TerminalSquare } from 'lucide-react';
import { gsap, prefersReducedMotion } from '../../lib/gsap';
import { Link, navigate } from '../../lib/router';

interface NavigationProps {
  /** Current URL path */
  path: string;
}

const links = [
  { href: '/', label: 'Home' },
  { href: '/core-dump', label: 'Core Dump' },
  { href: '/projects', label: 'Projects' },
  { href: '/contact', label: 'Contact' },
] as const;

function isActive(path: string, href: string) {
  return href === '/' ? path === '/' : path === href || path.startsWith(href + '/');
}

export default function Navigation({ path }: NavigationProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const bar = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useLayoutEffect(() => {
    if (prefersReducedMotion() || !bar.current) return;
    const ctx = gsap.context(() => {
      gsap.from(bar.current, { y: -16, autoAlpha: 0, duration: 0.6, ease: 'power2.out' });
    }, bar);
    return () => ctx.revert();
  }, []);

  return (
    <header className="fixed top-5 inset-x-0 z-[1500] flex flex-col items-center px-6 pointer-events-none">
      <nav
        ref={bar}
        className={`pointer-events-auto w-full max-w-5xl rounded-2xl border transition-[background,border-color,backdrop-filter] duration-300 ${
          scrolled || isOpen
            ? 'bg-[#070708]/85 backdrop-blur-md border-white/[0.06]'
            : 'bg-transparent border-transparent'
        }`}
      >
        <div className="page-container px-[var(--page-pad)]">
          <div className="flex justify-between items-center h-[4.5rem]">
            <Link
              href="/"
              onClick={() => setIsOpen(false)}
              className="font-display text-xl tracking-[0.28em] text-[var(--offwhite)] hover:text-white transition-colors"
              aria-label="Go to home"
            >
              Banele.dev
            </Link>

            <div className="hidden md:flex items-center gap-8">
              {links.map((link) => {
                const active = isActive(path, link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? 'page' : undefined}
                    className={`relative font-display text-base tracking-[0.22em] uppercase transition-colors ${
                      active ? 'text-[var(--brand-hot)]' : 'text-[#c8c8d0] hover:text-white'
                    }`}
                  >
                    {link.label}
                    {active && <span className="nav-underline" />}
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={() => navigate('/terminal')}
                className="inline-flex items-center gap-2 font-code text-xs text-[#c8c8d0] border border-white/10 rounded-md px-2.5 py-1.5 hover:text-white hover:border-white/30 transition-colors"
                aria-label="Open terminal"
                title="Open terminal (press `)"
              >
                <TerminalSquare size={14} />
                <kbd className="font-code">`</kbd>
              </button>
            </div>

            <button
              type="button"
              className="md:hidden p-2 text-[var(--offwhite)] hover:text-white"
              onClick={() => setIsOpen(!isOpen)}
              aria-expanded={isOpen}
              aria-label={isOpen ? 'Close menu' : 'Open menu'}
            >
              {isOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>

          {isOpen && (
            <div className="md:hidden border-t border-white/[0.06] pb-5">
              <div className="flex flex-col gap-1 pt-3">
                {links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setIsOpen(false)}
                    className={`font-display text-left px-1 py-3 tracking-[0.18em] uppercase ${
                      isActive(path, link.href) ? 'text-[var(--brand-hot)]' : 'text-[#d0d0d6]'
                    }`}
                  >
                    {link.label}
                  </Link>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    navigate('/terminal');
                  }}
                  className="flex items-center gap-2 font-code text-left px-1 py-3 text-[#d0d0d6]"
                >
                  <TerminalSquare size={16} /> Terminal
                </button>
              </div>
            </div>
          )}
        </div>
      </nav>
    </header>
  );
}
