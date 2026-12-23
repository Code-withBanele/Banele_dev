import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Maximize2, X } from 'lucide-react';
import { useSession, run, boot, echo, print, clearScreen } from '../../lib/terminal/session';
import { complete, commandNames, type Effect, type Line } from '../../lib/terminal/shell';
import { displayPath } from '../../lib/terminal/vfs';
import { navigate } from '../../lib/router';

interface TerminalProps {
  variant?: 'inline' | 'fullscreen';
  onClose?: () => void;
  autoFocus?: boolean;
}

function Prompt({ cwd }: { cwd: string }) {
  return (
    <span className="term-prompt" aria-hidden="true">
      <span className="term-user">banele@dev</span>
      <span className="term-muted">:</span>
      <span className="term-path">{displayPath(cwd)}</span>
      <span className="term-muted">$ </span>
    </span>
  );
}

function OutputLine({ line, onRun }: { line: Line; onRun: (cmd: string) => void }) {
  return (
    <div className="term-line">
      {line.map((span, i) => {
        const cls = span.tone ? `term-${span.tone}` : undefined;
        if (span.href) {
          return (
            <a key={i} className={`${cls ?? ''} term-link`} href={span.href} target="_blank" rel="noopener noreferrer">
              {span.text}
            </a>
          );
        }
        if (span.run) {
          return (
            <button key={i} type="button" className={`${cls ?? ''} term-link`} onClick={() => onRun(span.run!)}>
              {span.text}
            </button>
          );
        }
        return (
          <span key={i} className={cls}>
            {span.text || ' '}
          </span>
        );
      })}
    </div>
  );
}

/** Command-line text with the first word coloured by validity. */
function Highlighted({ text }: { text: string }) {
  const m = text.match(/^(\s*)(\S+)([\s\S]*)$/);
  if (!m) return <>{text}</>;
  const [, lead, word, rest] = m;
  const known = commandNames.includes(word.toLowerCase());
  const partial = commandNames.some((c) => c.startsWith(word.toLowerCase()));
  return (
    <>
      {lead}
      <span className={known ? 'term-accent' : partial ? undefined : 'term-error'}>{word}</span>
      {rest}
    </>
  );
}

export default function Terminal({ variant = 'inline', onClose, autoFocus = false }: TerminalProps) {
  const session = useSession();
  const fullscreen = variant === 'fullscreen';
  const [value, setValue] = useState('');
  const [caret, setCaret] = useState(0);
  const [focused, setFocused] = useState(false);
  const [histIndex, setHistIndex] = useState<number | null>(null);
  const draft = useRef('');
  const input = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => boot(), []);

  useEffect(() => {
    if (autoFocus) input.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  useLayoutEffect(() => {
    const el = body.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [session.items.length]);

  const apply = (effect?: Effect) => {
    if (!effect) return;
    if (effect.type === 'navigate') window.setTimeout(() => navigate(effect.to), 220);
    if (effect.type === 'fullscreen') navigate('/terminal');
    if (effect.type === 'exit') window.setTimeout(() => onClose?.(), 150);
  };

  const exec = (text: string) => {
    setValue('');
    setCaret(0);
    setHistIndex(null);
    apply(run(text, { fullscreen }));
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    exec(value);
  };

  const syncCaret = () => setCaret(input.current?.selectionStart ?? value.length);

  const setInput = (next: string) => {
    setValue(next);
    setCaret(next.length);
    requestAnimationFrame(() => input.current?.setSelectionRange(next.length, next.length));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const { history } = session;

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!history.length) return;
      if (histIndex === null) draft.current = value;
      const i = histIndex === null ? history.length - 1 : Math.max(0, histIndex - 1);
      setHistIndex(i);
      setInput(history[i]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (histIndex === null) return;
      const i = histIndex + 1;
      if (i >= history.length) {
        setHistIndex(null);
        setInput(draft.current);
      } else {
        setHistIndex(i);
        setInput(history[i]);
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const { value: next, options } = complete(value, session.cwd);
      if (options) {
        echo(value);
        print([options.map((o, i) => ({ text: (i ? '   ' : '') + o, tone: o.endsWith('/') ? 'dir' : 'file' }))]);
      }
      setInput(next);
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      clearScreen();
    } else if (e.key === 'c' && e.ctrlKey && !window.getSelection()?.toString()) {
      e.preventDefault();
      echo(value + '^C');
      setInput('');
    }
  };

  const focusInput = () => {
    if (window.getSelection()?.toString()) return; // let people copy output
    input.current?.focus({ preventScroll: true });
  };

  const chips =
    session.cwd === '/'
      ? ['ls', 'cd core-dump', 'cd projects', 'cat about.md', 'tree', 'help']
      : ['ls', 'cd ..', 'open .', 'tree', 'help'];
  if (!fullscreen) chips.push('fullscreen');

  return (
    <div className={`term term--${variant}`} data-theme={session.theme}>
      <div className="term-bar">
        <span className="term-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="term-title">banele@dev: {displayPath(session.cwd)}</span>
        {fullscreen ? (
          <button type="button" className="term-icon" onClick={onClose} aria-label="Exit full-screen terminal">
            <X size={15} />
          </button>
        ) : (
          <button type="button" className="term-icon" onClick={() => navigate('/terminal')} aria-label="Open full-screen terminal">
            <Maximize2 size={14} />
          </button>
        )}
      </div>

      <div ref={body} className="term-body" onMouseUp={focusInput}>
        <div role="log" aria-live="polite" aria-label="Terminal output">
          {session.items.map((item) =>
            item.kind === 'input' ? (
              <div key={item.id} className="term-line">
                <Prompt cwd={item.cwd} />
                <Highlighted text={item.text} />
              </div>
            ) : (
              <OutputLine key={item.id} line={item.line} onRun={exec} />
            ),
          )}
        </div>

        <form onSubmit={onSubmit} className="term-line term-inputline">
          <Prompt cwd={session.cwd} />
          <span className="term-field">
            <span className="term-mirror" aria-hidden="true">
              <Highlighted text={value.slice(0, caret)} />
              <span className={`term-cursor ${focused ? 'is-focused' : ''}`}>{value[caret] ?? ' '}</span>
              {value.slice(caret + 1)}
            </span>
            <input
              ref={input}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setCaret(e.target.selectionStart ?? e.target.value.length);
                setHistIndex(null);
              }}
              onKeyDown={onKeyDown}
              onKeyUp={syncCaret}
              onSelect={syncCaret}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              aria-label="Terminal command. Type help for a list of commands."
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
            />
          </span>
        </form>
      </div>

      <div className="term-chips" aria-label="Suggested commands">
        <span className="term-muted">try</span>
        {chips.map((c) => (
          <button key={c} type="button" onClick={() => exec(c)}>
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Full-screen terminal mode, mounted on /terminal. */
export function TerminalOverlay({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div className="term-overlay" role="dialog" aria-modal="true" aria-label="Full-screen terminal">
      <Terminal variant="fullscreen" onClose={onClose} autoFocus />
    </div>
  );
}
