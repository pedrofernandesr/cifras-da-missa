/**
 * Parser de acordes, tons e transposição de acordes individuais.
 * Sem dependências de React/DOM — 100% testável.
 */

export const NOTES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const NOTES_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
/** Grafia usada em Dó maior / Lá menor (sem armadura): mistura comum na prática. */
export const NOTES_MIXED = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

const NOTE_BASE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function noteIndex(note: string): number | null {
  const m = /^([A-G])(#|b)?$/.exec(note);
  if (!m) return null;
  let i = NOTE_BASE[m[1]];
  if (m[2] === '#') i++;
  else if (m[2] === 'b') i--;
  return (i + 12) % 12;
}

export interface Chord {
  root: string;
  quality: string;
  bass?: string;
}

// Qualidades aceitas: m, maj7, 7, 7M, sus2, sus4, dim, aug, add9, 6, 9, m7, m7b5, º, ø, (9), +, -, /9 ...
const QUALITY =
  '(?:maj|min|dim|aug|sus|add|omit|no|M|m|º|°|ø|Δ|\\+|-|\\d|b|#|\\(|\\)|,|\\/(?=\\d))*';
const CHORD_RE = new RegExp(`^([A-G])(#|b)?(${QUALITY})(?:\\/([A-G])(#|b)?)?$`);

export function parseChord(s: string): Chord | null {
  const m = CHORD_RE.exec(s);
  if (!m) return null;
  const quality = m[3] ?? '';
  // Parênteses precisam estar balanceados: "A7(9)" ok, "A7(9" não.
  let depth = 0;
  for (const ch of quality) {
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth < 0) return null;
    }
  }
  if (depth !== 0) return null;
  return {
    root: m[1] + (m[2] ?? ''),
    quality,
    bass: m[4] ? m[4] + (m[5] ?? '') : undefined,
  };
}

export function chordToString(c: Chord): string {
  return c.root + c.quality + (c.bass ? '/' + c.bass : '');
}

export function transposeNote(note: string, semitones: number, names: string[]): string {
  const i = noteIndex(note);
  if (i === null) return note;
  return names[(((i + semitones) % 12) + 12) % 12];
}

export function transposeChord(c: Chord, semitones: number, names: string[]): Chord {
  return {
    root: transposeNote(c.root, semitones, names),
    quality: c.quality,
    bass: c.bass ? transposeNote(c.bass, semitones, names) : undefined,
  };
}

// ---------------------------------------------------------------------------
// Tons
// ---------------------------------------------------------------------------

export interface Key {
  root: number;
  minor: boolean;
}

export const MAJOR_KEY_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const MINOR_KEY_NAMES = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];
export const ALL_KEYS = [...MAJOR_KEY_NAMES, ...MINOR_KEY_NAMES];

export function parseKey(s: string | undefined | null): Key | null {
  if (!s) return null;
  const c = parseChord(s.trim());
  if (!c) return null;
  const root = noteIndex(c.root);
  if (root === null) return null;
  return { root, minor: /^(m(?!aj)|min)/.test(c.quality) };
}

export function keyName(k: Key): string {
  return k.minor ? MINOR_KEY_NAMES[k.root] : MAJOR_KEY_NAMES[k.root];
}

/** Normaliza um nome de tom ("A#" -> "Bb", "D#m" -> "Ebm"). Retorna o original se inválido. */
export function normalizeKey(s: string): string {
  const k = parseKey(s);
  return k ? keyName(k) : s;
}

export function transposeKey(s: string, semitones: number): string {
  const k = parseKey(s);
  if (!k) return s;
  return keyName({ root: (((k.root + semitones) % 12) + 12) % 12, minor: k.minor });
}

const FLAT_MAJOR = new Set([1, 3, 5, 8, 10]); // Db Eb F Ab Bb
const FLAT_MINOR = new Set([0, 2, 3, 5, 7, 10]); // Cm Dm Ebm Fm Gm Bbm

/** Escolhe a grafia (bemóis ou sustenidos) coerente com o tom de destino. */
export function namesForKey(s: string | undefined | null): string[] {
  const k = parseKey(s);
  if (!k) return NOTES_MIXED;
  if (!k.minor) {
    if (k.root === 0) return NOTES_MIXED;
    return FLAT_MAJOR.has(k.root) ? NOTES_FLAT : NOTES_SHARP;
  }
  if (k.root === 9) return NOTES_MIXED;
  return FLAT_MINOR.has(k.root) ? NOTES_FLAT : NOTES_SHARP;
}

/** Distância em semitons de `from` até `to`, normalizada para -5..+6. */
export function semitonesBetween(from: string, to: string): number {
  const a = parseKey(from);
  const b = parseKey(to);
  if (!a || !b) return 0;
  let d = (((b.root - a.root) % 12) + 12) % 12;
  if (d > 6) d -= 12;
  return d;
}

export function formatSemitones(n: number): string {
  if (n === 0) return 'tom original';
  const abs = Math.abs(n);
  return `${n > 0 ? '+' : '−'}${abs} ${abs === 1 ? 'semitom' : 'semitons'}`;
}
