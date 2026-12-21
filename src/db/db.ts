import Dexie, { type Table } from 'dexie';
import type { BlocoModelo, Setlist, Song, Tag } from './types';

export interface ConfigRow {
  chave: string;
  valor: unknown;
}

export class CifrasDB extends Dexie {
  songs!: Table<Song, string>;
  setlists!: Table<Setlist, string>;
  tags!: Table<Tag, string>;
  blocos!: Table<BlocoModelo, string>;
  config!: Table<ConfigRow, string>;

  constructor() {
    super('cifras-da-missa');
    this.version(1).stores({
      songs: 'id, titulo, autor, *tags, atualizadoEm',
      setlists: 'id, data, nome',
      tags: 'id, &nome, tipo',
      blocos: 'id, ordem',
      config: 'chave',
    });
    this.version(2)
      .stores({
        songs: 'id, titulo, autor, *tags, atualizadoEm',
        setlists: 'id, data, nome',
        tags: 'id, &nome, tipo',
        blocos: 'id, ordem',
        config: 'chave',
      })
      .upgrade((tx) =>
        tx
          .table('songs')
          .toCollection()
          .modify((song: Song) => {
            if (song.cifraPendente === undefined) {
              song.cifraPendente = !song.conteudo || song.conteudo.trim().length === 0;
            }
          }),
      );
  }
}

export const db = new CifrasDB();

export function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    try {
      return crypto.randomUUID();
    } catch {
      /* contexto não seguro (http na rede local) */
    }
  }
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
}
