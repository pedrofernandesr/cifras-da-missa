export type CorLiturgica = 'verde' | 'roxo' | 'branco' | 'vermelho' | 'rosa' | 'preto';
export type TempoLiturgico =
  | 'Advento' | 'Natal' | 'Tempo Comum' | 'Quaresma' | 'Tríduo Pascal' | 'Páscoa';

export interface InfoLiturgica {
  tempo: TempoLiturgico;
  cor: CorLiturgica;
  hex: string;
  observacao?: string;
}

export const COR_HEX: Record<CorLiturgica, string> = {
  verde: '#2E7D32', roxo: '#6A1B9A', branco: '#F8F8F2',
  vermelho: '#C62828', rosa: '#E85D9A', preto: '#212121',
};

export const COR_NOME: Record<CorLiturgica, string> = {
  verde: 'verde',
  roxo: 'roxo',
  branco: 'branco',
  vermelho: 'vermelho',
  rosa: 'rosa',
  preto: 'preto',
};

export const CORES_LITURGICAS: { valor: CorLiturgica; nome: string; hex: string }[] = [
  { valor: 'verde', nome: 'Verde', hex: COR_HEX.verde },
  { valor: 'roxo', nome: 'Roxo', hex: COR_HEX.roxo },
  { valor: 'branco', nome: 'Branco', hex: COR_HEX.branco },
  { valor: 'vermelho', nome: 'Vermelho', hex: COR_HEX.vermelho },
  { valor: 'rosa', nome: 'Rosa', hex: COR_HEX.rosa },
  { valor: 'preto', nome: 'Preto', hex: COR_HEX.preto },
];

// Sempre datas LOCAIS (nunca UTC), para não errar o dia no fuso do Brasil.
const dia = (a: number, m: number, d: number) => new Date(a, m, d);
const soma = (dt: Date, n: number) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + n);
const num = (dt: Date) => dt.getFullYear() * 10000 + (dt.getMonth() + 1) * 100 + dt.getDate();

/** Converte "AAAA-MM-DD" para Date local (meio-dia local para evitar problemas de horário). */
export function parseISOLocal(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function pascoa(ano: number): Date {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const diaMes = ((h + l - 7 * m + 114) % 31) + 1;
  return dia(ano, mes - 1, diaMes);
}

function advento1(ano: number): Date {
  const natal = dia(ano, 11, 25);
  const dow = natal.getDay();
  const quartoDomingo = soma(natal, -(dow === 0 ? 7 : dow));
  return soma(quartoDomingo, -21);
}

// Batismo do Senhor (Brasil: Epifania no domingo entre 2 e 8 de jan.)
function batismo(ano: number): Date {
  let epifania = dia(ano, 0, 2);
  while (epifania.getDay() !== 0) epifania = soma(epifania, 1);
  return epifania.getDate() >= 7 ? soma(epifania, 1) : soma(epifania, 7);
}

const FESTAS_FIXAS: Record<string, [CorLiturgica, string]> = {
  '02-02': ['branco', 'Apresentação do Senhor'],
  '03-19': ['branco', 'São José'],
  '03-25': ['branco', 'Anunciação do Senhor'],
  '06-24': ['branco', 'Natividade de São João Batista'],
  '06-29': ['vermelho', 'São Pedro e São Paulo'],
  '08-06': ['branco', 'Transfiguração do Senhor'],
  '08-15': ['branco', 'Assunção de Nossa Senhora'],
  '09-14': ['vermelho', 'Exaltação da Santa Cruz'],
  '10-12': ['branco', 'Nossa Senhora Aparecida'],
  '11-01': ['branco', 'Todos os Santos'],
  '11-02': ['roxo', 'Finados'],
  '12-08': ['branco', 'Imaculada Conceição'],
  '12-26': ['vermelho', 'Santo Estêvão'],
  '12-27': ['branco', 'São João Evangelista'],
  '12-28': ['vermelho', 'Santos Inocentes'],
};

export function liturgiaDoDia(
  data: Date | string = new Date(),
  opcoes: { hora?: number; usarRosa?: boolean } = {},
): InfoLiturgica {
  const dt = typeof data === 'string' ? parseISOLocal(data) : data;
  const usarRosa = opcoes.usarRosa ?? true;
  const hora = opcoes.hora ?? dt.getHours();
  const d = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
  const ano = d.getFullYear();
  const n = num(d);
  const is = (x: Date) => num(x) === n;
  const mk = (tempo: TempoLiturgico, cor: CorLiturgica, observacao?: string): InfoLiturgica =>
    ({ tempo, cor, hex: COR_HEX[cor], observacao });

  const E = pascoa(ano);
  const cinzas = soma(E, -46), ramos = soma(E, -7), quintaSanta = soma(E, -3);
  const sextaSanta = soma(E, -2), sabadoSanto = soma(E, -1), pentecostes = soma(E, 49);
  const adv = advento1(ano), bat = batismo(ano);

  // 1) Cor do tempo litúrgico
  let base: InfoLiturgica;
  if (n >= num(adv)) {
    const noite24 = d.getMonth() === 11 && d.getDate() === 24 && hora >= 16;
    const natal = (d.getMonth() === 11 && d.getDate() >= 25) || noite24;
    base = natal ? mk('Natal', 'branco') : mk('Advento', 'roxo');
    if (!natal && usarRosa && is(soma(adv, 14))) base = mk('Advento', 'rosa', 'Domingo Gaudete');
  } else if (n <= num(bat)) {
    base = mk('Natal', 'branco');
  } else if (n < num(cinzas)) {
    base = mk('Tempo Comum', 'verde');
  } else if (n < num(E)) {
    base = mk('Quaresma', 'roxo');
    if (usarRosa && is(soma(E, -21))) base = mk('Quaresma', 'rosa', 'Domingo Laetare');
    if (is(ramos)) base = mk('Quaresma', 'vermelho', 'Domingo de Ramos');
    if (is(quintaSanta)) base = mk('Tríduo Pascal', 'branco', 'Quinta-feira Santa');
    if (is(sextaSanta)) base = mk('Tríduo Pascal', 'vermelho', 'Sexta-feira da Paixão');
    if (is(sabadoSanto))
      base = hora >= 18 ? mk('Tríduo Pascal', 'branco', 'Vigília Pascal') : mk('Tríduo Pascal', 'roxo', 'Sábado Santo');
  } else if (n <= num(pentecostes)) {
    base = is(pentecostes) ? mk('Páscoa', 'vermelho', 'Pentecostes') : mk('Páscoa', 'branco');
  } else {
    base = mk('Tempo Comum', 'verde');
  }

  // 2) Solenidades móveis (brancas). No Brasil, Ascensão e Corpus Christi
  //    podem ser na quinta ou transferidas ao domingo: aceitamos ambas.
  const moveis: [Date, string][] = [
    [soma(E, 39), 'Ascensão do Senhor'], [soma(E, 42), 'Ascensão do Senhor'],
    [soma(E, 56), 'Santíssima Trindade'],
    [soma(E, 60), 'Corpus Christi'], [soma(E, 63), 'Corpus Christi'],
    [soma(E, 68), 'Sagrado Coração de Jesus'],
    [soma(adv, -7), 'Cristo Rei'],
  ];
  for (const [dtMov, nome] of moveis) if (is(dtMov)) return mk(base.tempo, 'branco', nome);

  // 3) Festas fixas (não sobrepõem domingos de Advento/Quaresma/Páscoa nem Semana Santa/oitava)
  const domingoForte = d.getDay() === 0 && ['Advento', 'Quaresma', 'Páscoa'].includes(base.tempo);
  const semanaSantaOuOitava = n >= num(ramos) && n <= num(soma(E, 7));
  if (!domingoForte && !semanaSantaOuOitava) {
    const k = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const f = FESTAS_FIXAS[k];
    if (f) return mk(base.tempo, f[0], f[1]);
  }
  return base;
}

/** Resolve a informação litúrgica de um repertório respeitando `corManual` quando definida. */
export function liturgiaDaMissa(
  dataISO: string,
  corManual?: CorLiturgica | null,
  usarRosa = true,
): InfoLiturgica & { corCalculada: CorLiturgica; manual: boolean } {
  const auto = liturgiaDoDia(dataISO, { usarRosa });
  const cor = corManual ?? auto.cor;
  return {
    ...auto,
    cor,
    hex: COR_HEX[cor],
    corCalculada: auto.cor,
    manual: Boolean(corManual),
  };
}
