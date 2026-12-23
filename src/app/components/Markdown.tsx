/**
 * Small, dependency-free markdown renderer for Core Dump entries.
 * Builds React elements directly (no innerHTML), so content can't inject markup.
 */
import { Fragment, type ReactNode } from 'react';
import { Link } from '../../lib/router';

const KEYWORDS = new Set(
  'const let var function return if else for while do switch case break continue new class extends import from export default async await try catch finally throw typeof instanceof in of interface type enum implements public private protected readonly static void null undefined true false this super def self None True False elif lambda pass yield with as'.split(
    ' ',
  ),
);

function highlight(code: string): ReactNode[] {
  const re =
    /(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_$][\w$]*\b)/g;
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(code))) {
    if (m.index > last) out.push(code.slice(last, m.index));
    const [tok, com, str, num, word] = m;
    let cls: string | undefined;
    if (com) cls = 'tok-com';
    else if (str) cls = 'tok-str';
    else if (num) cls = 'tok-num';
    else if (word && KEYWORDS.has(word)) cls = 'tok-kw';
    else if (word && /^[A-Z]/.test(word)) cls = 'tok-type';
    out.push(cls ? <span key={k++} className={cls}>{tok}</span> : tok);
    last = m.index + tok.length;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}

function inline(text: string): ReactNode[] {
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|\[([^\]]+)\]\(([^)\s]+)\)/g;
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<code key={k++}>{m[1].slice(1, -1)}</code>);
    else if (m[2]) out.push(<strong key={k++}>{m[2].slice(2, -2)}</strong>);
    else {
      const href = m[4];
      const safe = /^(\/|#|https?:|mailto:)/.test(href) ? href : '#';
      out.push(
        safe.startsWith('/') ? (
          <Link key={k++} href={safe}>{m[3]}</Link>
        ) : (
          <a key={k++} href={safe} target="_blank" rel="noopener noreferrer">{m[3]}</a>
        ),
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export default function Markdown({ source }: { source: string }) {
  const lines = source.replace(/\r\n/g, '\n').trim().split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;
  let k = 0;

  while (i < lines.length) {
    const l = lines[i];

    if (l.startsWith('```')) {
      const lang = l.slice(3).trim();
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) code.push(lines[i++]);
      i++;
      blocks.push(
        <pre key={k++}>
          {lang && <span className="tok-lang">{lang}</span>}
          <code>{highlight(code.join('\n'))}</code>
        </pre>,
      );
      continue;
    }

    const h = l.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      // `#` in an entry body is a section heading: the page already owns the h1.
      const Tag = h[1].length === 1 ? 'h2' : 'h3';
      blocks.push(<Tag key={k++}>{inline(h[2])}</Tag>);
      i++;
      continue;
    }

    if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      const ordered = /^\s*\d+\./.test(l);
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, ''));
        i++;
      }
      const List = ordered ? 'ol' : 'ul';
      blocks.push(
        <List key={k++}>
          {items.map((it, j) => (
            <li key={j}>{inline(it)}</li>
          ))}
        </List>,
      );
      continue;
    }

    if (l.startsWith('>')) {
      const quote: string[] = [];
      while (i < lines.length && lines[i].startsWith('>')) quote.push(lines[i++].replace(/^>\s?/, ''));
      blocks.push(<blockquote key={k++}>{inline(quote.join(' '))}</blockquote>);
      continue;
    }

    if (!l.trim()) {
      i++;
      continue;
    }

    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(```|#{1,3}\s|>|\s*([-*]|\d+\.)\s)/.test(lines[i])) {
      para.push(lines[i++]);
    }
    blocks.push(<p key={k++}>{inline(para.join(' '))}</p>);
  }

  return <div className="prose-dump">{blocks.map((b, j) => <Fragment key={j}>{b}</Fragment>)}</div>;
}
