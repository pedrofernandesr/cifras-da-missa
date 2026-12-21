import { describe, expect, it } from 'vitest';
import {
  chordToString,
  namesForKey,
  normalizeKey,
  parseChord,
  parseKey,
  semitonesBetween,
  transposeChord,
  transposeKey,
} from '../chords';

const t = (c: string, n: number, key: string) => {
  const p = parseChord(c);
  if (!p) throw new Error('acorde inválido: ' + c);
  return chordToString(transposeChord(p, n, namesForKey(key)));
};

describe('parseChord', () => {
  it('reconhece acordes simples', () => {
    expect(parseChord('C')).toEqual({ root: 'C', quality: '', bass: undefined });
    expect(parseChord('G')?.root).toBe('G');
  });

  it('reconhece menores, sétimas e extensões', () => {
    for (const c of ['Am', 'Em7', 'G7', 'Cmaj7', 'C7M', 'Dsus4', 'Asus2', 'Bdim', 'Caug', 'Cadd9', 'A6', 'E9', 'Bm7b5', 'F#m7(b5)', 'E7(#9)', 'C°', 'G7/9', 'D4']) {
      expect(parseChord(c), c).not.toBeNull();
    }
    expect(parseChord('Bm7b5')).toEqual({ root: 'B', quality: 'm7b5', bass: undefined });
  });

  it('reconhece slash chords', () => {
    expect(parseChord('C/E')).toEqual({ root: 'C', quality: '', bass: 'E' });
    expect(parseChord('D/F#')).toEqual({ root: 'D', quality: '', bass: 'F#' });
    expect(parseChord('Am7/G')).toEqual({ root: 'A', quality: 'm7', bass: 'G' });
  });

  it('reconhece bemóis e sustenidos', () => {
    expect(parseChord('Bb')).toEqual({ root: 'Bb', quality: '', bass: undefined });
    expect(parseChord('F#m')).toEqual({ root: 'F#', quality: 'm', bass: undefined });
    expect(parseChord('Ebmaj7')?.root).toBe('Eb');
  });

  it('rejeita palavras comuns da letra', () => {
    for (const w of ['Deus', 'Amor', 'Bom', 'Glória', 'Cantai', 'Fé', 'Aleluia', 'A7(9', 'H', 'c']) {
      expect(parseChord(w), w).toBeNull();
    }
  });
});

describe('transposição de acordes', () => {
  it('acordes simples', () => {
    expect(t('C', 2, 'D')).toBe('D');
    expect(t('G', 2, 'A')).toBe('A');
    expect(t('E', 1, 'F')).toBe('F');
  });

  it('menores e sétimas', () => {
    expect(t('Am', 2, 'D')).toBe('Bm');
    expect(t('Em7', 3, 'Bb')).toBe('Gm7');
    expect(t('G7', 5, 'F')).toBe('C7');
    expect(t('Bm7b5', 2, 'D')).toBe('C#m7b5');
  });

  it('slash chords transpõem raiz e baixo', () => {
    expect(t('C/E', 2, 'D')).toBe('D/F#');
    expect(t('D/F#', -2, 'C')).toBe('C/E');
    expect(t('G/B', 3, 'Bb')).toBe('Bb/D');
  });

  it('usa bemol ou sustenido conforme o tom de destino', () => {
    // No tom de F usa Bb, no tom de D usa F#
    expect(t('A', 1, 'F')).toBe('Bb');
    expect(t('E', 2, 'D')).toBe('F#');
    expect(t('C', 1, 'Db')).toBe('Db');
    expect(t('C', 1, 'A')).toBe('C#');
    expect(t('G', 1, 'Ab')).toBe('Ab');
    expect(t('G', 1, 'E')).toBe('G#');
  });

  it('ida e volta retorna ao original', () => {
    for (const c of ['C', 'Am7', 'D/F#', 'Bb', 'F#m7(b5)', 'Ebmaj7', 'G7sus4']) {
      for (let n = -6; n <= 6; n++) {
        const ida = t(c, n, 'C');
        const volta = t(ida, -n, 'C');
        expect(parseChord(volta)?.quality).toBe(parseChord(c)?.quality);
        // compara pela altura (pitch class), não pela grafia
        expect(semitonesBetween(c.replace(/[^A-G#b].*$/, ''), volta.replace(/[^A-G#b].*$/, ''))).toBe(0);
      }
    }
  });
});

describe('tons', () => {
  it('parseKey identifica maior e menor', () => {
    expect(parseKey('Am')).toEqual({ root: 9, minor: true });
    expect(parseKey('Cmaj7')).toEqual({ root: 0, minor: false });
  });

  it('normaliza nomes de tom', () => {
    expect(normalizeKey('A#')).toBe('Bb');
    expect(normalizeKey('D#m')).toBe('Ebm');
    expect(normalizeKey('Gb')).toBe('F#');
  });

  it('transpõe tons', () => {
    expect(transposeKey('G', 2)).toBe('A');
    expect(transposeKey('G', -2)).toBe('F');
    expect(transposeKey('Em', 1)).toBe('Fm');
    expect(transposeKey('B', 1)).toBe('C');
  });

  it('distância entre tons', () => {
    expect(semitonesBetween('G', 'A')).toBe(2);
    expect(semitonesBetween('G', 'E')).toBe(-3);
    expect(semitonesBetween('C', 'F#')).toBe(6);
  });
});
