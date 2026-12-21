/**
 * Parser de cifras (texto completo): classificação de linhas, normalização do
 * formato com colchetes, transposição preservando alinhamento, detecção de tom
 * e modo "só letra".
 */
import { Chord, chordToString, namesForKey, parseChord, transposeChord, parseKey, keyName, noteIndex, normalizeKey } from './chords';

export type LineType = 'chords' | 'lyric' | 'section' | 'empty';

export type TokenKind = 'chord' | 'decor' | 'label';

export interface LineToken {
  text: string;
  start: number;
  kind: TokenKind;
  /** Para kind === 'chord' */
  chord?: Chord;
  prefix?: string;
  suffix?: string;
}

export interface SheetLine {
  type: LineType;
  text: string;
  tokens?: LineToken[];
}

const DECOR_RE = /^(\|+|:?\|\|?:?|-+|\/|x\d+|\d+x|\(\d+x\)|\(x\d+\)|\(\s*bis\s*\)|bis|\.{2,}|…|%|N\.?C\.?|\(|\))$/i;
const LABEL_RE = /^[A-Za-zÀ-ÿ0-9ºª.()'-]{1,20}:$/;
const BRACKET_LABEL_RE = /^\[[^\]]{1,30}\]$/;

/** Tenta interpretar um token como acorde, aceitando parênteses externos: "(A7)". */
export function matchChordToken(text: string): { chord: Chord; prefix: string; suffix: string } | null {
  const direct = parseChord(text);
  if (direct) return { chord: direct, prefix: '', suffix: '' };
  const m = /^(\(?)(.+?)(\)?)$/.exec(text);
  if (m && (m[1] || m[3])) {
    const inner = parseChord(m[2]);
    if (inner) return { chord: inner, prefix: m[1], suffix: m[3] };
  }
  return null;
}

/**
 * Verifica se o prefixo da linha é um rótulo entre colchetes (ex.: "[Intro] C Am Dm G"
 * ou "[Primeira Parte] G D") onde o conteúdo dos colchetes NÃO é um acorde.
 */
function extractLeadingBracketLabel(line: string): { label: string; start: number; end: number } | null {
  const m = /^(\s*)(\[[^\]]{1,35}\])(?=\s|$)/.exec(line);
  if (!m) return null;
  const inner = m[2].slice(1, -1).trim();
  if (matchChordToken(inner)) return null;
  return {
    label: m[2],
    start: m[1].length,
    end: m[1].length + m[2].length,
  };
}

/** Retorna os tokens se a linha for composta apenas por acordes (e decorações/rótulos), senão null. */
export function analyzeChordLine(line: string): LineToken[] | null {
  const tokens: LineToken[] = [];
  let chords = 0;
  let scanFrom = 0;

  const leadingBracket = extractLeadingBracketLabel(line);
  if (leadingBracket) {
    tokens.push({ text: leadingBracket.label, start: leadingBracket.start, kind: 'label' });
    scanFrom = leadingBracket.end;
  }

  // Aceita "(BIS)" com espaços internos no final da linha
  const bisMatch = /\(\s*bis\s*\)\s*$/i.exec(line.slice(scanFrom));
  const scanEnd = bisMatch ? scanFrom + bisMatch.index : line.length;

  const re = /\S+/g;
  re.lastIndex = scanFrom;
  let m: RegExpExecArray | null;
  let i = tokens.length;
  while ((m = re.exec(line)) && m.index < scanEnd) {
    const text = m[0];
    const c = matchChordToken(text);
    if (c) {
      chords++;
      tokens.push({ text, start: m.index, kind: 'chord', chord: c.chord, prefix: c.prefix, suffix: c.suffix });
    } else if (DECOR_RE.test(text)) {
      tokens.push({ text, start: m.index, kind: 'decor' });
    } else if (i === 0 && (LABEL_RE.test(text) || (BRACKET_LABEL_RE.test(text) && !matchChordToken(text.slice(1, -1).trim())))) {
      tokens.push({ text, start: m.index, kind: 'label' });
    } else {
      return null;
    }
    i++;
  }

  if (bisMatch) {
    tokens.push({
      text: bisMatch[0].trim(),
      start: scanEnd + bisMatch[0].search(/\S/),
      kind: 'decor',
    });
  }

  return chords > 0 ? tokens : null;
}

const SECTION_BRACKET_RE = /^\s*[[(][^\])]{1,40}[\])]\s*$/;
const SECTION_COLON_RE = /^\s*[A-Za-zÀ-ÿ0-9ºª .()'-]{1,30}:\s*$/;

export function classifyLine(line: string): SheetLine {
  if (line.trim() === '') return { type: 'empty', text: line };
  const tokens = analyzeChordLine(line);
  if (tokens) return { type: 'chords', text: line, tokens };
  if (SECTION_BRACKET_RE.test(line) || SECTION_COLON_RE.test(line)) return { type: 'section', text: line };
  return { type: 'lyric', text: line };
}

export function parseSheet(text: string): SheetLine[] {
  return text.split('\n').map(classifyLine);
}

// ---------------------------------------------------------------------------
// Formato com colchetes: "[C]Glória a [G]Deus" -> linha de acordes + linha de letra
// ---------------------------------------------------------------------------

export function convertInlineChords(line: string): string[] | null {
  // Se a linha já é uma linha de acordes (ex.: "[Intro] C Am Dm G"), não converter como inline
  if (analyzeChordLine(line)) return null;
  const re = /\[([^\]]+)\]/g;
  const matches = [...line.matchAll(re)];
  if (!matches.some((m) => matchChordToken(m[1].trim()))) return null;
  let chordLine = '';
  let lyric = '';
  let last = 0;
  for (const m of matches) {
    const inner = m[1].trim();
    const idx = m.index ?? 0;
    if (!matchChordToken(inner)) {
      lyric += line.slice(last, idx + m[0].length);
      last = idx + m[0].length;
      continue;
    }
    lyric += line.slice(last, idx);
    last = idx + m[0].length;
    let pos = lyric.length;
    const minPos = chordLine.length ? chordLine.length + 1 : 0;
    if (pos < minPos) {
      lyric += ' '.repeat(minPos - pos);
      pos = minPos;
    }
    chordLine = chordLine.padEnd(pos) + inner;
  }
  lyric += line.slice(last);
  if (lyric.trim() === '') return [chordLine];
  return [chordLine, lyric.trimEnd()];
}

const TOM_LINE_RE = /^\s*tom\s*:\s*([A-G](?:#|b)?(?:m(?!aj)|min)?)\b.*$/i;
const MD_LINK_ONLY_LINE_RE = /^\s*(?:!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\(\s*https?:\/\/[^)]+\s*\))\s*$/;
const MD_INLINE_LINK_RE = /\[([^\]]+)\]\(\s*https?:\/\/[^)]+\s*\)/g;
const CSS_RULE_LINE_RE = /^\s*[a-z0-9_.,#:*\s>+~[\]="'()-]+\{[^}]*\}\s*$/i;

/**
 * Extrai metadados do texto colado (como "Tom: X") e devolve o texto limpo + tom lido.
 */
export function parseImportedText(raw: string): { conteudo: string; tomLido?: string } {
  let tomLido: string | undefined;
  const cleanedLines: string[] = [];
  for (const rawLine of raw.replace(/\r\n?/g, '\n').split('\n')) {
    const tomMatch = TOM_LINE_RE.exec(rawLine);
    if (tomMatch) {
      if (!tomLido && parseKey(tomMatch[1])) {
        tomLido = normalizeKey(tomMatch[1]);
      }
      continue;
    }
    // Ignora linhas que são apenas links/imagens em markdown ou trechos CSS colados de HTML
    if (MD_LINK_ONLY_LINE_RE.test(rawLine) || CSS_RULE_LINE_RE.test(rawLine)) continue;
    // Substitui links markdown inline "[texto](https://...)" apenas pelo texto (ou remove se o texto for URL)
    const semMd = rawLine.replace(MD_INLINE_LINK_RE, (_, label: string) => (/^https?:\/\//i.test(label.trim()) ? '' : label));
    cleanedLines.push(semMd);
  }
  return {
    conteudo: normalizeChordSheet(cleanedLines.join('\n')),
    tomLido,
  };
}

/** Normaliza o texto colado para o formato interno (acordes em linha própria sobre a letra). */
export function normalizeChordSheet(raw: string): string {
  const lines = raw
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .split('\n')
    .filter((l) => !TOM_LINE_RE.test(l) && !MD_LINK_ONLY_LINE_RE.test(l) && !CSS_RULE_LINE_RE.test(l))
    .map((l) =>
      l
        .replace(MD_INLINE_LINK_RE, (_, label: string) => (/^https?:\/\//i.test(label.trim()) ? '' : label))
        .replace(/\t/g, '    ')
        .replace(/\s+$/, ''),
    );
  const out: string[] = [];
  for (const l of lines) {
    const conv = convertInlineChords(l);
    if (conv) out.push(...conv);
    else out.push(l);
  }
  // remove linhas vazias repetidas e nas pontas
  const compact: string[] = [];
  for (const l of out) {
    if (l === '' && compact.length && compact[compact.length - 1] === '') continue;
    compact.push(l);
  }
  while (compact.length && compact[0] === '') compact.shift();
  while (compact.length && compact[compact.length - 1] === '') compact.pop();
  return compact.join('\n');
}

// ---------------------------------------------------------------------------
// Transposição
// ---------------------------------------------------------------------------

function renderToken(t: LineToken, semitones: number, names: string[]): string {
  if (t.kind !== 'chord' || !t.chord) return t.text;
  return (t.prefix ?? '') + chordToString(transposeChord(t.chord, semitones, names)) + (t.suffix ?? '');
}

/**
 * Reconstrói a linha de acordes mantendo cada acorde na coluna original.
 * Se um acorde ficou maior e encostaria no próximo, o próximo é empurrado o mínimo
 * necessário (sempre ao menos um espaço entre acordes).
 */
export function rebuildChordLine(tokens: LineToken[], render: (t: LineToken) => string): string {
  let out = '';
  for (const t of tokens) {
    if (out.length < t.start) out = out.padEnd(t.start);
    else if (out.length > 0) out += ' ';
    out += render(t);
  }
  // indentação inicial é preservada; espaços no fim da linha não têm significado
  return out;
}

export function transposeLine(line: string, semitones: number, names: string[]): string {
  const tokens = analyzeChordLine(line);
  if (!tokens) return line; // letra e demais linhas nunca são alteradas
  return rebuildChordLine(tokens, (t) => renderToken(t, semitones, names));
}

/**
 * Transpõe uma cifra inteira.
 * @param targetKey tom de destino (define se usa bemóis ou sustenidos)
 */
export function transposeSheet(text: string, semitones: number, targetKey?: string): string {
  const n = ((semitones % 12) + 12) % 12;
  if (n === 0) return text;
  const names = namesForKey(targetKey);
  return text
    .split('\n')
    .map((l) => transposeLine(l, n, names))
    .join('\n');
}

// ---------------------------------------------------------------------------
// Tom provável
// ---------------------------------------------------------------------------

export interface KeyGuess {
  primeiro?: string;
  ultimo?: string;
  sugerido?: string;
  tomLido?: string;
}

function chordAsKey(c: Chord): string | undefined {
  const root = noteIndex(c.root);
  if (root === null) return undefined;
  return keyName({ root, minor: /^(m(?!aj)|min)/.test(c.quality) });
}

export function guessKey(text: string): KeyGuess {
  let tomLido: string | undefined;
  for (const line of text.split('\n')) {
    const m = TOM_LINE_RE.exec(line);
    if (m && parseKey(m[1])) {
      tomLido = normalizeKey(m[1]);
      break;
    }
  }
  const lines = parseSheet(text);
  const chords: Chord[] = [];
  for (const l of lines) {
    if (l.type === 'chords' && l.tokens) {
      for (const t of l.tokens) if (t.kind === 'chord' && t.chord) chords.push(t.chord);
    }
  }
  if (!chords.length) return tomLido ? { tomLido, sugerido: tomLido } : {};
  const primeiro = chordAsKey(chords[0]);
  const ultimo = chordAsKey(chords[chords.length - 1]);
  let inferido = primeiro && ultimo && parseKey(primeiro)?.root === parseKey(ultimo)?.root ? ultimo : primeiro;

  // Se a cifra começa com linha de Intro e o 1º e último acordes não batem,
  // verifica o 1º acorde da primeira linha cantada (após a intro). Se ele for o acorde mais frequente, usa-o.
  if (primeiro && ultimo && parseKey(primeiro)?.root !== parseKey(ultimo)?.root) {
    const freq = new Map<string, number>();
    for (const c of chords) {
      const k = chordAsKey(c);
      if (k) freq.set(k, (freq.get(k) ?? 0) + 1);
    }
    for (let i = 0; i < lines.length - 1; i++) {
      const l = lines[i];
      const next = lines[i + 1];
      if (l.type === 'chords' && next?.type === 'lyric' && l.tokens) {
        const firstSung = l.tokens.find((t) => t.kind === 'chord' && t.chord)?.chord;
        const k = firstSung ? chordAsKey(firstSung) : undefined;
        if (k && (freq.get(k) ?? 0) >= (freq.get(primeiro) ?? 0)) {
          inferido = k;
        }
        break;
      }
    }
  }

  return { primeiro, ultimo, sugerido: tomLido ?? inferido, tomLido };
}

// ---------------------------------------------------------------------------
// Só letra
// ---------------------------------------------------------------------------

export function lyricsOnly(text: string): string {
  const out: string[] = [];
  for (const l of parseSheet(text)) {
    if (l.type === 'chords') continue;
    if (l.type === 'empty' && (out.length === 0 || out[out.length - 1] === '')) continue;
    out.push(l.type === 'empty' ? '' : l.text);
  }
  while (out.length && out[out.length - 1] === '') out.pop();
  return out.join('\n');
}

export function countChords(text: string): number {
  let n = 0;
  for (const l of parseSheet(text)) if (l.tokens) n += l.tokens.filter((t) => t.kind === 'chord').length;
  return n;
}
