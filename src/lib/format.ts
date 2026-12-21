/** Utilitários de formatação e busca. */

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function todayISO(d = new Date()): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** "2026-11-29" -> "29/11" */
export function ddmm(iso?: string): string {
  if (!iso) return '';
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

/** "2026-11-29" -> "29/11/2026" */
export function ddmmyyyy(iso?: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

export function diaSemana(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return DIAS[new Date(y, m - 1, d).getDay()];
}

/** Remove acentos e caixa para busca. */
export function normalizeSearch(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function matchesSearch(haystack: string[], query: string): boolean {
  const q = normalizeSearch(query);
  if (!q) return true;
  const words = q.split(/\s+/);
  const h = normalizeSearch(haystack.join(' '));
  return words.every((w) => h.includes(w));
}

export function isUrl(s?: string): boolean {
  return !!s && /^https?:\/\/\S+$/i.test(s.trim());
}
