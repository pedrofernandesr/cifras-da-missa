import type { Setlist, SetlistItem, Song } from '../db/types';
import { normalizeKey, semitonesBetween, transposeKey } from './chords';
import { lyricsOnly, transposeSheet } from './chordsheet';
import { ddmmyyyy, diaSemana } from './format';
import { COR_NOME, liturgiaDaMissa } from './liturgia';

export interface DisplayInfo {
  /** Tom que soa (o combinado no ensaio). */
  soante: string;
  /** Tom das formas tocadas no violão (soante − capo). */
  forma: string;
  capo: number;
  /** Semitons aplicados ao conteúdo armazenado. */
  semitons: number;
  /** Diferença entre o tom soante atual e o tom padrão da música. */
  diffOriginal: number;
  texto: string;
}

/**
 * O conteúdo da Song está escrito nas formas de (tomPadrao − song.capo).
 * Para exibir no tom `tom` com capo `capo`, mostramos as formas de (tom − capo).
 */
export function displayInfo(song: Song, tom?: string, capo?: number): DisplayInfo {
  const soante = normalizeKey(tom || song.tomPadrao);
  const c = Math.max(0, capo ?? song.capo ?? 0);
  const forma = transposeKey(soante, -c);
  const tomConteudo = transposeKey(song.tomPadrao, -(song.capo || 0));
  const semitons = semitonesBetween(tomConteudo, forma);
  return {
    soante,
    forma,
    capo: c,
    semitons,
    diffOriginal: semitonesBetween(song.tomPadrao, soante),
    texto: transposeSheet(song.conteudo, semitons, forma),
  };
}

export function isSemCifraIntencional(notaItem?: string, notaSong?: string): boolean {
  const texto = `${notaItem ?? ''} ${notaSong ?? ''}`;
  return /\b(a\s+capel+a|n[aã]o\s+precisa\s+de\s+cifra|sem\s+cifra)\b/i.test(texto);
}

/**
 * Indica se a música deve ser exibida com aviso de "Cifra pendente".
 * Se o item ou a música tiver nota "a capela" ou "não precisa de cifra" e estiver sem cifra, NÃO mostra aviso de pendente.
 */
export function isSongPendente(song: Song, notaItem?: string): boolean {
  const semCifra = Boolean(song.cifraPendente) || !song.conteudo || song.conteudo.trim().length === 0;
  if (!semCifra) return false;
  if ((!song.conteudo || song.conteudo.trim().length === 0) && isSemCifraIntencional(notaItem, song.notas)) {
    return false;
  }
  return true;
}

export function itemsOrdenados(s: Setlist): SetlistItem[] {
  const ordemBloco = new Map(s.blocos.map((b, i) => [b.id, i]));
  return s.itens
    .filter((i) => ordemBloco.has(i.bloco))
    .sort((a, b) => ordemBloco.get(a.bloco)! - ordemBloco.get(b.bloco)! || a.ordem - b.ordem);
}

/** Resumo legível da liturgia da missa: ex. "Advento · roxo" ou "Advento · rosa · Domingo Gaudete". */
export function resumoLiturgico(s: Setlist, usarRosa = true): string {
  const info = liturgiaDaMissa(s.data, s.corManual, usarRosa);
  const partes = [info.tempo, COR_NOME[info.cor]];
  if (info.observacao) partes.push(info.observacao);
  return partes.join(' · ');
}

/** Texto para WhatsApp: blocos com título e tom de cada música. */
export function setlistToText(s: Setlist, songs: Map<string, Song>, usarRosa = true): string {
  const linhas: string[] = [];
  linhas.push(`🎵 *${s.nome}*`);
  linhas.push(`📅 ${diaSemana(s.data)}, ${ddmmyyyy(s.data)} · ${resumoLiturgico(s, usarRosa)}`);
  linhas.push('');
  for (const b of s.blocos) {
    const itens = s.itens.filter((i) => i.bloco === b.id).sort((a, c) => a.ordem - c.ordem);
    if (!itens.length && !b.nota) continue;
    linhas.push(`*${b.nome}*`);
    if (!itens.length && b.nota) {
      linhas.push(`• _${b.nota}_`);
      continue;
    }
    for (const it of itens) {
      const song = songs.get(it.songId);
      if (!song) continue;
      const capo = it.capo > 0 ? ` (capo ${it.capo}, forma ${transposeKey(it.tomNoRepertorio, -it.capo)})` : '';
      linhas.push(`• ${song.titulo} – ${normalizeKey(it.tomNoRepertorio)}${capo}`);
      if (it.notas) linhas.push(`   _${it.notas}_`);
    }
  }
  return linhas.join('\n').trim();
}

/** Texto "só letra" de todo o repertório, para enviar aos cantores. */
export function setlistLyricsText(s: Setlist, songs: Map<string, Song>): string {
  const partes: string[] = [`*${s.nome}* – ${ddmmyyyy(s.data)}`];
  for (const b of s.blocos) {
    for (const it of s.itens.filter((i) => i.bloco === b.id).sort((a, c) => a.ordem - c.ordem)) {
      const song = songs.get(it.songId);
      if (!song) continue;
      partes.push(`*${b.nome.toUpperCase()} – ${song.titulo}*\n${lyricsOnly(song.conteudo).replace(/^ +/gm, '')}`);
    }
  }
  return partes.join('\n\n');
}

export function nextSundayISO(from = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
