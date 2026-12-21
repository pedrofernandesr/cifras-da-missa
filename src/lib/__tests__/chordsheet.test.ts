import { describe, expect, it } from 'vitest';
import {
  classifyLine,
  convertInlineChords,
  guessKey,
  lyricsOnly,
  normalizeChordSheet,
  parseImportedText,
  transposeSheet,
} from '../chordsheet';

const SHEET = [
  'Intro: G D Em C',
  '',
  'G         D/F#     Em',
  '  Vinde todos, povo amado',
  'C            D        G',
  '  Cantar com alegria ao Senhor',
].join('\n');

describe('classificação de linhas', () => {
  it('identifica linhas de acordes', () => {
    expect(classifyLine('G   D/F#   Em7   C').type).toBe('chords');
    expect(classifyLine('  Am  |  F  |  C  G  ').type).toBe('chords');
    expect(classifyLine('Intro: G D Em C').type).toBe('chords');
    expect(classifyLine('[Intro] C Am Dm G').type).toBe('chords');
    expect(classifyLine('[Primeira Parte] G D Em C').type).toBe('chords');
    expect(classifyLine('Ab Gm Fm Eb (BIS)').type).toBe('chords');
    expect(classifyLine('(G  D)  2x').type).toBe('chords');
  });

  it('transpõe linhas com rótulo [Intro] mantendo o rótulo intacto', () => {
    expect(transposeSheet('[Intro] C Am Dm G', 9, 'A')).toBe('[Intro] A F#m Bm E');
    expect(transposeSheet('[Primeira Parte]\nC  G\nLetra', 2, 'D')).toBe('[Primeira Parte]\nD  A\nLetra');
  });

  it('lê Tom: X e ignora links em markdown ao importar', () => {
    const raw = [
      'Tom: Cm',
      '[Ver no site](https://exemplo.com/cifra)',
      '[Intro] Cm Fm Bb Eb',
      '[Primeira Parte]',
      'Cm        Ab',
      'Quando virá, Senhor',
    ].join('\n');
    const parsed = parseImportedText(raw);
    expect(parsed.tomLido).toBe('Cm');
    expect(parsed.conteudo).not.toContain('https://exemplo.com');
    expect(parsed.conteudo).not.toContain('Tom:');
    expect(transposeSheet(parsed.conteudo, -1, 'Bm')).toContain('[Intro] Bm Em A  D');
  });

  it('identifica letra, seções e vazias', () => {
    expect(classifyLine('Vinde todos, povo amado').type).toBe('lyric');
    expect(classifyLine('E o povo cantou').type).toBe('lyric');
    expect(classifyLine('A paz esteja convosco').type).toBe('lyric');
    expect(classifyLine('[Refrão]').type).toBe('section');
    expect(classifyLine('Refrão:').type).toBe('section');
    expect(classifyLine('   ').type).toBe('empty');
  });
});

describe('transposição de cifra', () => {
  it('linhas de letra ficam intactas', () => {
    const out = transposeSheet(SHEET, 2, 'A').split('\n');
    const orig = SHEET.split('\n');
    expect(out[3]).toBe(orig[3]);
    expect(out[5]).toBe(orig[5]);
  });

  it('transpõe acordes e mantém as colunas', () => {
    const out = transposeSheet(SHEET, 2, 'A').split('\n');
    expect(out[0]).toBe('Intro: A E F#m D');
    expect(out[2]).toBe('A         E/G#     F#m');
    // cada acorde continua começando na mesma coluna
    expect(out[2].indexOf('E/G#')).toBe(SHEET.split('\n')[2].indexOf('D/F#'));
    expect(out[2].indexOf('F#m')).toBe(SHEET.split('\n')[2].indexOf('Em'));
    expect(out[4]).toBe('D            E        A');
  });

  it('acordes mais curtos não puxam os seguintes', () => {
    const out = transposeSheet('C#m7   F#7   B', 1, 'C');
    expect(out).toBe('Dm7    G7    C');
    expect(out.indexOf('G7')).toBe(7);
  });

  it('acordes mais longos empurram o próximo só se houver colisão', () => {
    const out = transposeSheet('C D', 1, 'C');
    expect(out).toBe('C# Eb');
  });

  it('usa bemóis no tom de F', () => {
    expect(transposeSheet('C  F  G7  C', 5, 'F')).toBe('F  Bb C7  F');
  });

  it('ida e volta retorna exatamente o texto original', () => {
    const espaçada = SHEET.split('\n').slice(1).join('\n');
    for (let n = 1; n < 12; n++) {
      const ida = transposeSheet(espaçada, n, 'C');
      const volta = transposeSheet(ida, 12 - n, 'G');
      expect(volta).toBe(espaçada);
    }
  });

  it('ida e volta em linha apertada preserva os acordes', () => {
    const linha = 'Intro: G D Em C';
    for (let n = 1; n < 12; n++) {
      const volta = transposeSheet(transposeSheet(linha, n, 'C'), 12 - n, 'G');
      expect(volta.trim().split(/\s+/)).toEqual(linha.split(' '));
    }
  });

  it('transposição zero não altera nada', () => {
    expect(transposeSheet(SHEET, 0, 'G')).toBe(SHEET);
    expect(transposeSheet(SHEET, 12, 'G')).toBe(SHEET);
  });
});

describe('formato com colchetes', () => {
  it('converte [C] no meio da letra para linha de acordes', () => {
    expect(convertInlineChords('[G]Vinde todos, [D]povo amado')).toEqual([
      'G'.padEnd(13) + 'D',
      'Vinde todos, povo amado',
    ]);
  });

  it('evita colisão de acordes próximos', () => {
    const [chords, lyric] = convertInlineChords('[Am7]a[D]mor')!;
    expect(chords.split(/\s+/)).toEqual(['Am7', 'D']);
    expect(chords.indexOf('D')).toBeGreaterThan(3);
    expect(lyric.replace(/\s/g, '')).toBe('amor');
  });

  it('mantém colchetes que não são acordes', () => {
    expect(convertInlineChords('[Refrão]')).toBeNull();
  });

  it('normaliza texto colado', () => {
    const out = normalizeChordSheet('[C]Luz do [G]dia\r\n\r\n\r\n\t[F]Paz\n');
    expect(out).toBe('C      G\nLuz do dia\n\n    F\n    Paz');
  });
});

describe('tom provável e só letra', () => {
  it('sugere tom pelo primeiro e último acorde', () => {
    expect(guessKey(SHEET).sugerido).toBe('G');
    expect(guessKey('Am  F  C  G\nletra\nAm').sugerido).toBe('Am');
    expect(guessKey('sem acordes aqui')).toEqual({});
  });

  it('modo só letra remove linhas de acordes', () => {
    expect(lyricsOnly(SHEET)).toBe('  Vinde todos, povo amado\n  Cantar com alegria ao Senhor');
  });
});
