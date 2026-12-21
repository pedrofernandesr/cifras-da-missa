/**
 * Ponto único de acesso aos dados para as telas.
 * Para plugar um backend no futuro, troque `dexieRepositories` por outra implementação
 * de `Repositories` (ver ./repository.ts).
 */
import { dexieRepositories } from './dexieRepository';
import type { Repositories } from './repository';

export const repo: Repositories = dexieRepositories;

export * from './types';
export type { NewSong } from './repository';
