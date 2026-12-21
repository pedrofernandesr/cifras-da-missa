/**
 * Dados iniciais. As 3 músicas são INVENTADAS para este app (sem direitos autorais de terceiros),
 * apenas para demonstrar cifra, transposição, capo e rolagem.
 */
import { db, uid } from './db';
import type { BlocoModelo, Setlist, SetlistItem, Song, Tag } from './types';

export const BLOCOS_PADRAO = [
  'Entrada',
  'Ato Penitencial',
  'Glória',
  'Salmo',
  'Aleluia',
  'Ofertório',
  'Santo',
  'Amém',
  'Cordeiro',
  'Comunhão',
  'Final',
];
export const BLOCOS_OPCIONAIS = ['Pós-comunhão', 'Bênção'];
export const TEMPOS_LITURGICOS = ['Advento', 'Natal', 'Quaresma', 'Páscoa', 'Tempo Comum'];

const VINDE = `Intro: G  D  Em  C  (2x)

G              D
  Vinde, povo reunido,
Em             C
  vinde à casa do Senhor,
G             D/F#      Em
  trazei a vida e o caminho,
C          D          G
  tudo o que somos é louvor.

[Refrão]
C          D         G     Em
  Abre-se a porta, a mesa é luz,
C          D            G
  somos um só povo em Jesus.

G              D
  Vinde, jovens e crianças,
Em              C
  vinde, idosos e pastor,
G            D/F#     Em
  cada história é esperança,
C          D            G
  cada passo, um sim de amor.

(Refrão)`;

const PIEDADE = `D           A/C#      Bm
  Senhor, que vieste salvar
G            A          D
  os corações arrependidos,
Bm         F#m       G      A
  tende piedade, tende piedade de nós.

D           A/C#      Bm
  Cristo, que vieste chamar
G            A           D
  os pecadores à tua mesa,
Bm         F#m       G      A
  tende piedade, tende piedade de nós.

D           A/C#      Bm
  Senhor, que estás junto ao Pai
G            A           D
  e intercedes por teu povo,
Bm         F#m       G      A    D
  tende piedade, tende piedade de nós.`;

const PAO = `Intro: C  G/B  Am  F

C              G/B
  No pão partido sobre a mesa
Am            Em
  reconhecemos teu olhar,
F              C/E
  no vinho novo da promessa
Dm7          G7
  aprendemos a amar.

[Refrão]
       F          G
Pão da partilha, vida doada,
Em            Am
  fonte de graça e de união,
       Dm7         G
quem de ti come não tem mais fome,
         F    G7   C
quem de ti bebe é irmão.

C              G/B
  Na estrada longa do deserto
Am            Em
  és o maná que vem do céu,
F              C/E
  no coração que estava incerto
Dm7          G7
  fazes morada e fazes véu.

(Refrão)

C              G/B
  Ao repartir o que nos deste
Am            Em
  multiplicaste o nosso pão,
F              C/E
  e o pouco que a gente oferece
Dm7          G7
  vira festa e comunhão.

[Final]
F    G    Em   Am
Dm7  G7   C`;

export async function ensureSeed(): Promise<void> {
  const seeded = await db.config.get('seeded');
  if (seeded) return;

  await db.transaction('rw', [db.songs, db.setlists, db.tags, db.blocos, db.config], async () => {
    if ((await db.config.get('seeded')) !== undefined) return;
    const t = Date.now();

    const tags: Tag[] = [
      ...[...BLOCOS_PADRAO, ...BLOCOS_OPCIONAIS].map((nome) => ({ id: uid(), nome, tipo: 'momento' as const })),
      ...TEMPOS_LITURGICOS.map((nome) => ({ id: uid(), nome, tipo: 'tempo' as const })),
    ];
    await db.tags.bulkPut(tags);

    const blocos: BlocoModelo[] = [
      ...BLOCOS_PADRAO.map((nome, i) => ({ id: uid(), nome, tag: nome, ordem: i, ativo: true, padrao: true })),
      ...BLOCOS_OPCIONAIS.map((nome, i) => ({ id: uid(), nome, tag: nome, ordem: BLOCOS_PADRAO.length + i, ativo: false, padrao: true })),
    ];
    // Pós-comunhão fica logo após Comunhão; Bênção antes do Final
    blocos.find((b) => b.nome === 'Pós-comunhão')!.ordem = 9.5;
    blocos.find((b) => b.nome === 'Bênção')!.ordem = 9.7;
    blocos.sort((a, b) => a.ordem - b.ordem).forEach((b, i) => (b.ordem = i));
    await db.blocos.bulkPut(blocos);

    const song = (s: Omit<Song, 'id' | 'criadoEm' | 'atualizadoEm' | 'notas'> & { notas?: string }): Song => ({
      notas: '',
      ...s,
      id: uid(),
      criadoEm: t,
      atualizadoEm: t,
    });
    const vinde = song({
      titulo: 'Vinde, Povo Reunido',
      autor: 'Exemplo (Cifras da Missa)',
      tomPadrao: 'G',
      capo: 0,
      conteudo: VINDE,
      tags: ['Entrada', 'Final', 'Tempo Comum'],
      notas: 'Intro 2x G-D',
    });
    const piedade = song({
      titulo: 'Senhor, Piedade (Exemplo)',
      autor: 'Exemplo (Cifras da Missa)',
      tomPadrao: 'D',
      capo: 0,
      conteudo: PIEDADE,
      tags: ['Ato Penitencial', 'Quaresma', 'Advento', 'Tempo Comum'],
    });
    const pao = song({
      titulo: 'Pão da Partilha',
      autor: 'Exemplo (Cifras da Missa)',
      tomPadrao: 'D',
      capo: 2,
      conteudo: PAO,
      tags: ['Comunhão', 'Ofertório', 'Páscoa', 'Tempo Comum'],
      notas: 'Cifra escrita com capo na 2ª casa (formas de C, soa em D).',
    });
    await db.songs.bulkPut([vinde, piedade, pao]);

    const ano = new Date().getFullYear();
    const sBlocos = blocos.filter((b) => b.ativo).map((b) => ({ id: uid(), nome: b.nome, tag: b.tag }));
    const bid = (nome: string) => sBlocos.find((b) => b.nome === nome)!.id;
    const item = (bloco: string, s: Song, extra: Partial<SetlistItem> = {}): SetlistItem => ({
      id: uid(),
      bloco: bid(bloco),
      songId: s.id,
      ordem: 0,
      tomNoRepertorio: s.tomPadrao,
      capo: s.capo,
      notas: '',
      ...extra,
    });
    const setlist: Setlist = {
      id: uid(),
      nome: 'Missa 29/11 – Abertura do Festejo',
      data: `${ano}-11-29`,
      corManual: null,
      blocos: sBlocos,
      itens: [
        item('Entrada', vinde, { notas: 'Intro 2x G-D' }),
        item('Ato Penitencial', piedade),
        item('Comunhão', pao, { notas: 'Repetir refrão no final' }),
        item('Final', vinde, { tomNoRepertorio: 'A', notas: 'Só o refrão, 2x, subindo um tom' }),
      ],
      criadoEm: t,
      atualizadoEm: t,
    };
    await db.setlists.put(setlist);
    await db.config.put({ chave: 'seeded', valor: t });
  });
}

/** Pede armazenamento persistente para reduzir o risco de o navegador apagar os dados. */
export async function requestPersistentStorage(): Promise<boolean | undefined> {
  try {
    if (!navigator.storage?.persist) return undefined;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return undefined;
  }
}
