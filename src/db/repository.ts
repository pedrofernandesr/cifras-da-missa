/**
 * Contratos da camada de dados. As telas falam SÓ com estas interfaces (via `repo`).
 * Hoje a implementação é local (Dexie/IndexedDB). Para sincronizar no futuro, basta
 * criar outra implementação (ex.: Dexie como cache + API) e trocar em `db/index.ts`.
 */
import type { BackupData, BlocoModelo, CorLiturgica, Setlist, SetlistBloco, SetlistItem, Settings, Song, Tag, TagTipo } from './types';

export type NewSong = Omit<Song, 'id' | 'criadoEm' | 'atualizadoEm'>;

export interface SongRepository {
  list(): Promise<Song[]>;
  get(id: string): Promise<Song | undefined>;
  getMany(ids: string[]): Promise<Song[]>;
  create(data: NewSong): Promise<Song>;
  update(id: string, patch: Partial<NewSong>): Promise<void>;
  /** Remove a música e os itens de repertório que a usam. */
  remove(id: string): Promise<void>;
  /** Quantos repertórios usam a música. */
  usageCount(id: string): Promise<number>;
}

export interface SetlistRepository {
  list(): Promise<Setlist[]>;
  get(id: string): Promise<Setlist | undefined>;
  create(data: { nome: string; data: string; corManual?: CorLiturgica | null }): Promise<Setlist>;
  update(id: string, patch: Partial<Pick<Setlist, 'nome' | 'data' | 'corManual'>>): Promise<void>;
  remove(id: string): Promise<void>;
  duplicate(id: string): Promise<Setlist | undefined>;
  setBlocos(id: string, blocos: SetlistBloco[]): Promise<void>;
  addItem(setlistId: string, blocoId: string, song: Song): Promise<SetlistItem | undefined>;
  replaceItemSong(setlistId: string, itemId: string, song: Song): Promise<void>;
  updateItem(setlistId: string, itemId: string, patch: Partial<Omit<SetlistItem, 'id'>>): Promise<void>;
  removeItem(setlistId: string, itemId: string): Promise<void>;
  reorderItems(setlistId: string, blocoId: string, orderedIds: string[]): Promise<void>;
  /** songId -> data (AAAA-MM-DD) da última vez em que foi usada (repertórios até hoje). */
  lastUsedMap(excludeSetlistId?: string): Promise<Map<string, string>>;
}

export interface TagRepository {
  list(): Promise<Tag[]>;
  create(nome: string, tipo: TagTipo): Promise<Tag>;
  remove(id: string): Promise<void>;
}

export interface BlocoRepository {
  list(): Promise<BlocoModelo[]>;
  create(nome: string): Promise<BlocoModelo>;
  update(id: string, patch: Partial<Omit<BlocoModelo, 'id'>>): Promise<void>;
  reorder(orderedIds: string[]): Promise<void>;
  remove(id: string): Promise<void>;
}

export interface SettingsRepository {
  get(): Promise<Settings>;
  update(patch: Partial<Settings>): Promise<void>;
}

export interface BackupRepository {
  exportAll(): Promise<BackupData>;
  importAll(data: BackupData, modo: 'mesclar' | 'substituir'): Promise<{ songs: number; setlists: number }>;
}

export interface Repositories {
  songs: SongRepository;
  setlists: SetlistRepository;
  tags: TagRepository;
  blocos: BlocoRepository;
  settings: SettingsRepository;
  backup: BackupRepository;
}
