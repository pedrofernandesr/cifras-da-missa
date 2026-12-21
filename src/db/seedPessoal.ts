/**
 * Carregador idempotente do repertório e cifras pessoais a partir de `data/seed-pessoal.json`.
 * Separado do seed de exemplo (`src/db/seed.ts`); nenhuma letra fica em `.ts`/`.tsx`.
 */
import { db } from './db';
import { repo } from './index';
import type { SetlistBloco, SetlistItem, Song } from './types';
import { guessKey } from '../lib/chordsheet';

interface SeedSongInput {
  slug: string;
  titulo: string;
  autor: string;
  tomPadrao?: string;
  capo?: number;
  cifraPendente?: boolean;
  tags: string[];
  notas?: string;
  fonteUrl?: string;
  linkAudio?: string;
  conteudo: string;
}

interface SeedBlocoInput {
  nome: string;
  tag: string;
  songSlug?: string;
  tomNoRepertorio?: string;
  capo?: number;
  notas?: string;
  notaBloco?: string;
  personalizado?: boolean;
}

interface SeedSetlistInput {
  id: string;
  nome: string;
  data: string;
  blocos: SeedBlocoInput[];
}

interface SeedPessoalData {
  removerRepertorioExemplo?: string;
  songs: SeedSongInput[];
  setlist?: SeedSetlistInput;
  setlists?: SeedSetlistInput[];
}

const globSeed = import.meta.glob<{ default: SeedPessoalData }>('../../data/seed-pessoal.json', { eager: true });

export async function ensurePersonalSeed(): Promise<void> {
  const mod = Object.values(globSeed)[0];
  const data = mod?.default;
  if (!data) return;

  const listaSetlists: SeedSetlistInput[] = [
    ...(data.setlist ? [data.setlist] : []),
    ...(data.setlists ?? []),
  ];

  await db.transaction('rw', [db.songs, db.setlists, db.tags, db.blocos], async () => {
    const existentes = await repo.songs.list();
    const songPorSlugOuTitulo = new Map<string, Song>();
    for (const s of existentes) {
      songPorSlugOuTitulo.set(s.id, s);
      songPorSlugOuTitulo.set(s.titulo.toLowerCase(), s);
    }

    // 1) Garante as Songs do seed pessoal de forma idempotente (sem duplicar)
    for (const sIn of data.songs) {
      const idFixo = `song-${sIn.slug}`;
      const atual = songPorSlugOuTitulo.get(idFixo) ?? songPorSlugOuTitulo.get(sIn.titulo.toLowerCase());
      const tomInferido = sIn.tomPadrao || guessKey(sIn.conteudo).sugerido || 'C';
      const temCifra = Boolean(sIn.conteudo && sIn.conteudo.trim().length > 0);
      const pendente = sIn.cifraPendente ?? !temCifra;

      for (const tagNome of sIn.tags) {
        await repo.tags.create(tagNome, tagNome === 'Advento' ? 'tempo' : 'momento');
      }

      if (!atual) {
        const now = Date.now();
        const nova: Song = {
          id: idFixo,
          titulo: sIn.titulo,
          autor: sIn.autor,
          tomPadrao: tomInferido,
          capo: sIn.capo ?? 0,
          conteudo: sIn.conteudo,
          cifraPendente: pendente,
          tags: sIn.tags,
          notas: sIn.notas ?? '',
          fonteUrl: sIn.fonteUrl,
          linkAudio: sIn.linkAudio,
          criadoEm: now,
          atualizadoEm: now,
        };
        await db.songs.put(nova);
        songPorSlugOuTitulo.set(sIn.slug, nova);
        songPorSlugOuTitulo.set(idFixo, nova);
      } else {
        // Se estava pendente/vazia ou se o seed trouxe uma cifra com alinhamento atualizado, sincroniza
        if (((!atual.conteudo || atual.cifraPendente) && temCifra) || (temCifra && atual.conteudo !== sIn.conteudo && atual.id === idFixo)) {
          await repo.songs.update(atual.id, {
            titulo: sIn.titulo || atual.titulo,
            conteudo: sIn.conteudo,
            tomPadrao: tomInferido,
            capo: sIn.capo ?? atual.capo,
            cifraPendente: false,
            fonteUrl: atual.fonteUrl ?? sIn.fonteUrl,
            linkAudio: atual.linkAudio ?? sIn.linkAudio,
            autor: atual.autor || sIn.autor,
          });
        }
        songPorSlugOuTitulo.set(sIn.slug, atual);
      }
    }

    // 2) Garante blocos personalizados no modelo sem duplicar
    const blocosModelo = await repo.blocos.list();
    for (const sl of listaSetlists) {
      for (const bIn of sl.blocos) {
        if (bIn.personalizado && !blocosModelo.some((b) => b.nome.toLowerCase() === bIn.nome.toLowerCase())) {
          const criado = await repo.blocos.create(bIn.nome);
          blocosModelo.push(criado);
        }
      }
    }

    // 3) Remove apenas o repertório de exemplo do seed inicial ("Missa 29/11 – Abertura do Festejo")
    const todosSetlists = await repo.setlists.list();
    if (data.removerRepertorioExemplo) {
      for (const sl of todosSetlists) {
        if (sl.nome === data.removerRepertorioExemplo) {
          await repo.setlists.remove(sl.id);
        }
      }
    }

    // 4) Cria/atualiza cada repertório do seed pessoal de forma idempotente
    for (const slIn of listaSetlists) {
      const jaExiste = todosSetlists.find((s) => s.id === slIn.id || s.nome === slIn.nome);
      if (!jaExiste) {
        const blocos: SetlistBloco[] = [];
        const itens: SetlistItem[] = [];
        for (const bIn of slIn.blocos) {
          const blocoId = `bloco-${bIn.nome.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
          blocos.push({
            id: blocoId,
            nome: bIn.nome,
            tag: bIn.tag,
            nota: bIn.notaBloco,
          });
          if (bIn.songSlug) {
            const song = songPorSlugOuTitulo.get(bIn.songSlug);
            if (song) {
              itens.push({
                id: `item-${slIn.id}-${bIn.songSlug}`,
                bloco: blocoId,
                songId: song.id,
                ordem: 0,
                tomNoRepertorio: bIn.tomNoRepertorio || song.tomPadrao,
                capo: bIn.capo ?? song.capo ?? 0,
                notas: bIn.notas ?? '',
              });
            }
          }
        }
        const now = Date.now();
        await db.setlists.put({
          id: slIn.id,
          nome: slIn.nome,
          data: slIn.data,
          corManual: null,
          blocos,
          itens,
          criadoEm: now,
          atualizadoEm: now,
        });
      } else {
        // Se o repertório já existe, sincroniza blocos que ganharam música e corrige itens que estavam com tom provisório "C" de quando a cifra ainda estava pendente
        let alterou = false;
        const blocosAtualizados = jaExiste.blocos.map((b) => ({ ...b }));
        const itensAtualizados = jaExiste.itens.map((i) => ({ ...i }));
        for (const bIn of slIn.blocos) {
          if (!bIn.songSlug) continue;
          const blocoExistente = blocosAtualizados.find((b) => b.nome.toLowerCase() === bIn.nome.toLowerCase());
          const song = songPorSlugOuTitulo.get(bIn.songSlug);
          if (!blocoExistente || !song) continue;
          const itemExistente = itensAtualizados.find((i) => i.songId === song.id && i.bloco === blocoExistente.id);
          if (itemExistente) {
            const tomDesejado = bIn.tomNoRepertorio || song.tomPadrao;
            if (itemExistente.tomNoRepertorio === 'C' && tomDesejado !== 'C') {
              itemExistente.tomNoRepertorio = tomDesejado;
              alterou = true;
            }
            if (bIn.notas !== undefined && itemExistente.notas === 'Folha' && bIn.notas !== 'Folha') {
              itemExistente.notas = bIn.notas;
              alterou = true;
            }
            continue;
          }
          const jaTemItemNoBloco = itensAtualizados.some((i) => i.bloco === blocoExistente.id);
          const musicaJaNoSetlist = itensAtualizados.some((i) => i.songId === song.id);
          if (!jaTemItemNoBloco && !musicaJaNoSetlist) {
            itensAtualizados.push({
              id: `item-${slIn.id}-${bIn.songSlug}`,
              bloco: blocoExistente.id,
              songId: song.id,
              ordem: 0,
              tomNoRepertorio: bIn.tomNoRepertorio || song.tomPadrao,
              capo: bIn.capo ?? song.capo ?? 0,
              notas: bIn.notas ?? '',
            });
            if (blocoExistente.nota && /a definir/i.test(blocoExistente.nota)) {
              blocoExistente.nota = undefined;
            }
            alterou = true;
          }
        }
        if (alterou) {
          await db.setlists.update(jaExiste.id, {
            blocos: blocosAtualizados,
            itens: itensAtualizados,
            atualizadoEm: Date.now(),
          });
        }
      }
    }
  });
}
