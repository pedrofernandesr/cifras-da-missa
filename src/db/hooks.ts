/**
 * Hooks reativos: re-renderizam automaticamente quando os dados mudam.
 * Usam liveQuery do Dexie sobre a camada de repositório.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { repo } from './index';
import { DEFAULT_SETTINGS } from './types';

export function useSongs() {
  return useLiveQuery(() => repo.songs.list(), []);
}

export function useSong(id: string | undefined) {
  return useLiveQuery(() => (id ? repo.songs.get(id) : undefined), [id]);
}

export function useSetlists() {
  return useLiveQuery(() => repo.setlists.list(), []);
}

/** undefined = carregando; null = não encontrado */
export function useSetlist(id: string | undefined) {
  return useLiveQuery(async () => (id ? (await repo.setlists.get(id)) ?? null : null), [id]);
}

export function useSongsByIds(ids: string[]) {
  const key = [...new Set(ids)].sort().join(',');
  return useLiveQuery(async () => {
    const list = await repo.songs.getMany(key ? key.split(',') : []);
    return new Map(list.map((s) => [s.id, s]));
  }, [key]);
}

export function useTags() {
  return useLiveQuery(() => repo.tags.list(), []);
}

export function useBlocosModelo() {
  return useLiveQuery(() => repo.blocos.list(), []);
}

export function useSettings() {
  return useLiveQuery(() => repo.settings.get(), []) ?? DEFAULT_SETTINGS;
}

export function useLastUsed(excludeSetlistId?: string) {
  return useLiveQuery(() => repo.setlists.lastUsedMap(excludeSetlistId), [excludeSetlistId]);
}
