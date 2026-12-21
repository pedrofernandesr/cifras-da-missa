import { memo, useMemo, type ReactNode } from 'react';
import { parseSheet, type LineToken, type SheetLine } from '../lib/chordsheet';

type Bloco =
  | { k: 'pair'; chord: SheetLine; lyric: string }
  | { k: 'chords'; line: SheetLine }
  | { k: 'lyric' | 'section' | 'empty'; text: string };

function build(text: string, soLetra: boolean): Bloco[] {
  const lines = parseSheet(text);
  const out: Bloco[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.type === 'chords') {
      if (soLetra) continue;
      const next = lines[i + 1];
      if (next && next.type === 'lyric') {
        out.push({ k: 'pair', chord: l, lyric: next.text });
        i++;
      } else out.push({ k: 'chords', line: l });
    } else if (l.type === 'empty') {
      if (soLetra && (out.length === 0 || out[out.length - 1].k === 'empty')) continue;
      out.push({ k: 'empty', text: '' });
    } else {
      out.push({ k: l.type, text: soLetra ? l.text.replace(/^ +/, '') : l.text });
    }
  }
  return out;
}

function TokenSpan({ t }: { t: LineToken }) {
  return <b className={t.kind === 'chord' ? 'chord' : 'chord-lbl'}>{t.text}</b>;
}

function ChordOnlyLine({ line }: { line: SheetLine }) {
  const parts: ReactNode[] = [];
  let pos = 0;
  for (const t of line.tokens ?? []) {
    if (t.start > pos) parts.push(line.text.slice(pos, t.start));
    parts.push(<TokenSpan key={t.start} t={t} />);
    pos = t.start + t.text.length;
  }
  return <div className="sl sl-chords">{parts}</div>;
}

/**
 * Linha de acordes + letra. É quebrada em "palavras" que não se separam e, dentro
 * delas, em pedaços que começam em cada acorde. Assim, se a tela for estreita, a
 * linha quebra entre palavras SEM desalinhar os acordes.
 */
function PairLine({ chord, lyric }: { chord: SheetLine; lyric: string }) {
  const tokens = chord.tokens ?? [];
  const len = Math.max(chord.text.length, lyric.length);
  const C = chord.text.padEnd(len);
  const L = lyric.padEnd(len);
  const starts = new Map(tokens.map((t) => [t.start, t]));
  const insideToken = (p: number) => tokens.some((t) => p > t.start && p < t.start + t.text.length);

  const wordStarts: number[] = [0];
  for (let p = 1; p < len; p++) {
    if (L[p] !== ' ' && L[p - 1] === ' ' && !insideToken(p)) wordStarts.push(p);
  }
  const chunkStarts = new Set<number>([...wordStarts, ...tokens.map((t) => t.start)]);

  return (
    <div className="sl sl-pair">
      {wordStarts.map((ws, wi) => {
        const we = wordStarts[wi + 1] ?? len;
        const cs = [...chunkStarts].filter((p) => p >= ws && p < we).sort((a, b) => a - b);
        return (
          <span className="w" key={ws}>
            {cs.map((a, ci) => {
              const b = cs[ci + 1] ?? we;
              const t = starts.get(a);
              const tEnd = t ? a + t.text.length : a;
              return (
                <span className="ck" key={a}>
                  <span className="ck-c">
                    {t ? <TokenSpan t={t} /> : null}
                    {C.slice(tEnd, b) || (t ? '' : ' ')}
                  </span>
                  <span className="ck-l">{L.slice(a, b) || ' '}</span>
                </span>
              );
            })}
          </span>
        );
      })}
    </div>
  );
}

interface Props {
  text: string;
  fontSize: number;
  soLetra?: boolean;
  className?: string;
}

export const ChordSheet = memo(function ChordSheet({ text, fontSize, soLetra = false, className = '' }: Props) {
  const blocos = useMemo(() => build(text, soLetra), [text, soLetra]);
  return (
    <div className={`sheet ${soLetra ? 'sheet-letra' : ''} ${className}`} style={{ fontSize }}>
      {blocos.map((b, i) => {
        switch (b.k) {
          case 'pair':
            return <PairLine key={i} chord={b.chord} lyric={b.lyric} />;
          case 'chords':
            return <ChordOnlyLine key={i} line={b.line} />;
          case 'section':
            return (
              <div key={i} className="sl sl-section">
                {b.text.trim()}
              </div>
            );
          case 'empty':
            return <div key={i} className="sl sl-empty" />;
          default:
            return (
              <div key={i} className="sl sl-lyric">
                {b.text}
              </div>
            );
        }
      })}
    </div>
  );
});
