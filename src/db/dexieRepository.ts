import { db, uid } from './db';
import type { BackupRepository, BlocoRepository, Repositories, SetlistRepository, SettingsRepository, SongRepository, TagRepository } from './repository';
import { DEFAULT_SETTINGS, type BackupData, type Setlist, type SetlistItem, type Settings } from './types';
import { todayISO } from '../lib/format';

const now = () => Date.now();

async function touchSetlist(id: string, fn: (s: Setlist) => void): Promise<void> {
  await db.transaction('rw', db.setlists, async () => {
    const s = await db.setlists.get(id);
    if (!s) return;
    fn(s);
    s.atualizadoEm = now();
    await db.setlists.put(s);
  });
}

function sortedItems(s: Setlist, blocoId: string): SetlistItem[] {
  return s.itens.filter((i) => i.bloco === blocoId).sort((a, b) => a.ordem - b.ordem);
}

const songs: SongRepository = {
  list: () => db.songs.toArray(),
  get: (id) => db.songs.get(id),
  async getMany(ids) {
    const r = await db.songs.bulkGet([...new Set(ids)]);
    return r.filter((s): s is NonNullable<typeof s> => !!s);
  },
  async create(data) {
    const temConteudo = Boolean(data.conteudo && data.conteudo.trim().length > 0);
    const s = {
      ...data,
      cifraPendente: data.cifraPendente ?? !temConteudo,
      id: uid(),
      criadoEm: now(),
      atualizadoEm: now(),
    };
    await db.songs.add(s);
    return s;
  },
  async update(id, patch) {
    await db.songs.update(id, { ...patch, atualizadoEm: now() });
  },
  async remove(id) {
    await db.transaction('rw', db.songs, db.setlists, async () => {
      await db.songs.delete(id);
      await db.setlists.toCollection().modify((s) => {
        if (s.itens.some((i) => i.songId === id)) s.itens = s.itens.filter((i) => i.songId !== id);
      });
    });
  },
  async usageCount(id) {
    const all = await db.setlists.toArray();
    return all.filter((s) => s.itens.some((i) => i.songId === id)).length;
  },
};

const setlists: SetlistRepository = {
  async list() {
    return db.setlists.orderBy('data').toArray();
  },
  get: (id) => db.setlists.get(id),
  async create({ nome, data, corManual }) {
    const modelo = (await db.blocos.orderBy('ordem').toArray()).filter((b) => b.ativo);
    const s: Setlist = {
      id: uid(),
      nome,
      data,
      corManual: corManual ?? null,
      blocos: modelo.map((b) => ({ id: uid(), nome: b.nome, tag: b.tag })),
      itens: [],
      criadoEm: now(),
      atualizadoEm: now(),
    };
    await db.setlists.add(s);
    return s;
  },
  async update(id, patch) {
    await db.setlists.update(id, { ...patch, atualizadoEm: now() });
  },
  async remove(id) {
    await db.setlists.delete(id);
  },
  async duplicate(id) {
    const orig = await db.setlists.get(id);
    if (!orig) return undefined;
    const mapa = new Map<string, string>();
    const blocos = orig.blocos.map((b) => {
      const nid = uid();
      mapa.set(b.id, nid);
      return { ...b, id: nid };
    });
    const copia: Setlist = {
      ...structuredClone(orig),
      id: uid(),
      nome: `${orig.nome} (cópia)`,
      data: todayISO() > orig.data ? todayISO() : orig.data,
      blocos,
      itens: orig.itens.map((i) => ({ ...i, id: uid(), bloco: mapa.get(i.bloco) ?? i.bloco })),
      criadoEm: now(),
      atualizadoEm: now(),
    };
    await db.setlists.add(copia);
    return copia;
  },
  async setBlocos(id, blocos) {
    await touchSetlist(id, (s) => {
      const ids = new Set(blocos.map((b) => b.id));
      s.blocos = blocos;
      s.itens = s.itens.filter((i) => ids.has(i.bloco));
    });
  },
  async addItem(setlistId, blocoId, song) {
    let item: SetlistItem | undefined;
    await touchSetlist(setlistId, (s) => {
      const doBloco = sortedItems(s, blocoId);
      item = {
        id: uid(),
        bloco: blocoId,
        songId: song.id,
        ordem: doBloco.length ? doBloco[doBloco.length - 1].ordem + 1 : 0,
        tomNoRepertorio: song.tomPadrao,
        capo: song.capo ?? 0,
        notas: '',
      };
      s.itens.push(item);
    });
    return item;
  },
  async replaceItemSong(setlistId, itemId, song) {
    await touchSetlist(setlistId, (s) => {
      const it = s.itens.find((i) => i.id === itemId);
      if (!it) return;
      it.songId = song.id;
      it.tomNoRepertorio = song.tomPadrao;
      it.capo = song.capo ?? 0;
      it.fontSize = undefined;
    });
  },
  async updateItem(setlistId, itemId, patch) {
    await touchSetlist(setlistId, (s) => {
      const it = s.itens.find((i) => i.id === itemId);
      if (it) Object.assign(it, patch);
    });
  },
  async removeItem(setlistId, itemId) {
    await touchSetlist(setlistId, (s) => {
      s.itens = s.itens.filter((i) => i.id !== itemId);
    });
  },
  async reorderItems(setlistId, blocoId, orderedIds) {
    await touchSetlist(setlistId, (s) => {
      orderedIds.forEach((id, idx) => {
        const it = s.itens.find((i) => i.id === id && i.bloco === blocoId);
        if (it) it.ordem = idx;
      });
    });
  },
  async lastUsedMap(excludeSetlistId) {
    const hoje = todayISO();
    const mapa = new Map<string, string>();
    await db.setlists.each((s) => {
      if (s.id === excludeSetlistId || s.data > hoje) return;
      for (const it of s.itens) {
        const atual = mapa.get(it.songId);
        if (!atual || atual < s.data) mapa.set(it.songId, s.data);
      }
    });
    return mapa;
  },
};

const tags: TagRepository = {
  list: () => db.tags.toArray(),
  async create(nome, tipo) {
    const existente = await db.tags.where('nome').equals(nome).first();
    if (existente) return existente;
    const t = { id: uid(), nome, tipo };
    await db.tags.add(t);
    return t;
  },
  async remove(id) {
    await db.tags.delete(id);
  },
};

const blocos: BlocoRepository = {
  list: () => db.blocos.orderBy('ordem').toArray(),
  async create(nome) {
    const todos = await db.blocos.toArray();
    const b = { id: uid(), nome, tag: nome, ordem: todos.length ? Math.max(...todos.map((x) => x.ordem)) + 1 : 0, ativo: true, padrao: false };
    await db.blocos.add(b);
    await tags.create(nome, 'momento');
    return b;
  },
  async update(id, patch) {
    await db.blocos.update(id, patch);
  },
  async reorder(orderedIds) {
    await db.transaction('rw', db.blocos, async () => {
      await Promise.all(orderedIds.map((id, ordem) => db.blocos.update(id, { ordem })));
    });
  },
  async remove(id) {
    await db.blocos.delete(id);
  },
};

const settings: SettingsRepository = {
  async get() {
    const row = await db.config.get('settings');
    return { ...DEFAULT_SETTINGS, ...((row?.valor as Partial<Settings>) ?? {}) };
  },
  async update(patch) {
    await db.transaction('rw', db.config, async () => {
      const atual = await settings.get();
      await db.config.put({ chave: 'settings', valor: { ...atual, ...patch } });
    });
  },
};

const backup: BackupRepository = {
  async exportAll(): Promise<BackupData> {
    const [s, l, t, b, cfg] = await Promise.all([db.songs.toArray(), db.setlists.toArray(), db.tags.toArray(), db.blocos.toArray(), settings.get()]);
    return {
      app: 'cifras-da-missa',
      versao: 1,
      exportadoEm: new Date().toISOString(),
      songs: s,
      setlists: l,
      tags: t,
      blocos: b,
      settings: cfg,
    };
  },
  async importAll(data, modo) {
    if (!data || data.app !== 'cifras-da-missa' || !Array.isArray(data.songs) || !Array.isArray(data.setlists)) {
      throw new Error('Arquivo de backup inválido.');
    }
    await db.transaction('rw', [db.songs, db.setlists, db.tags, db.blocos, db.config], async () => {
      if (modo === 'substituir') {
        await Promise.all([db.songs.clear(), db.setlists.clear(), db.tags.clear(), db.blocos.clear()]);
      }
      await db.songs.bulkPut(data.songs);
      await db.setlists.bulkPut(data.setlists);
      if (Array.isArray(data.tags)) {
        const existentes = new Set((await db.tags.toArray()).map((t) => t.nome));
        await db.tags.bulkPut(data.tags.filter((t) => modo === 'substituir' || !existentes.has(t.nome)));
      }
      if (Array.isArray(data.blocos) && (modo === 'substituir' || (await db.blocos.count()) === 0)) {
        await db.blocos.bulkPut(data.blocos);
      }
      if (data.settings && modo === 'substituir') {
        await db.config.put({ chave: 'settings', valor: { ...DEFAULT_SETTINGS, ...data.settings } });
      }
    });
    return { songs: data.songs.length, setlists: data.setlists.length };
  },
};

export const dexieRepositories: Repositories = { songs, setlists, tags, blocos, settings, backup };
