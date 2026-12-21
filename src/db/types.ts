/** Tipos do domínio. Independentes de Dexie — servem para qualquer backend futuro. */
import type { CorLiturgica } from '../lib/liturgia';

export type { CorLiturgica };

export interface Song {
  id: string;
  titulo: string;
  autor: string;
  /** Tom soante (o que a assembleia ouve). */
  tomPadrao: string;
  /** Capo com que a cifra está escrita (0 = sem capo). */
  capo: number;
  /** Texto da cifra no formato interno (acordes em linha própria sobre a letra). */
  conteudo: string;
  /** true quando a música foi cadastrada no repertório mas a cifra ainda não foi colada. */
  cifraPendente?: boolean;
  tags: string[];
  notas: string;
  fontSizePadrao?: number;
  fonteUrl?: string;
  linkAudio?: string;
  criadoEm: number;
  atualizadoEm: number;
}

export interface SetlistItem {
  id: string;
  /** id do bloco (dentro de Setlist.blocos) */
  bloco: string;
  songId: string;
  ordem: number;
  tomNoRepertorio: string;
  capo: number;
  fontSize?: number;
  notas: string;
}

/** Bloco dentro de um repertório (cópia do modelo no momento da criação). */
export interface SetlistBloco {
  id: string;
  nome: string;
  /** Tag usada para priorizar músicas na escolha. */
  tag: string;
  /** Nota opcional do bloco (ex.: quando o bloco ainda está sem música definida: "Hino – tom D – a definir"). */
  nota?: string;
}

export interface Setlist {
  id: string;
  nome: string;
  /** AAAA-MM-DD */
  data: string;
  /** Cor manual opcional (para festa de padroeiro ou solenidade local). Se null/undefined, usa a cor calculada pela data. */
  corManual?: CorLiturgica | null;
  blocos: SetlistBloco[];
  itens: SetlistItem[];
  criadoEm: number;
  atualizadoEm: number;
}

/** Bloco do modelo da missa (configurável pelo usuário). */
export interface BlocoModelo {
  id: string;
  nome: string;
  tag: string;
  ordem: number;
  ativo: boolean;
  /** true = veio do modelo padrão (não pode ser excluído, só desativado) */
  padrao: boolean;
}

export type TagTipo = 'momento' | 'tempo' | 'outro';

export interface Tag {
  id: string;
  nome: string;
  tipo: TagTipo;
}

export type Tema = 'claro' | 'escuro' | 'contraste';

export interface Settings {
  fontSizePadrao: number;
  tema: Tema;
  velocidadeRolagem: number;
  soLetra: boolean;
  usarRosa: boolean;
  /** Tempo em minutos para manter a tela acesa sem interação (0 = sempre acesa enquanto em 1º plano). Padrão: 5 min. */
  tempoTelaAcesaMin: number;
  ultimoBackup?: number;
}

export const DEFAULT_SETTINGS: Settings = {
  fontSizePadrao: 18,
  tema: 'escuro',
  velocidadeRolagem: 3,
  soLetra: false,
  usarRosa: true,
  tempoTelaAcesaMin: 5,
};

export const FONT_MIN = 10;
export const FONT_MAX = 56;

export interface BackupData {
  app: 'cifras-da-missa';
  versao: number;
  exportadoEm: string;
  songs: Song[];
  setlists: Setlist[];
  tags: Tag[];
  blocos: BlocoModelo[];
  settings: Settings;
}
