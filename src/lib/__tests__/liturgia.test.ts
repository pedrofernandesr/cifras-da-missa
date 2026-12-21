import { describe, expect, it } from 'vitest';
import { COR_HEX, liturgiaDoDia, pascoa } from '../liturgia';

const d = (iso: string) => {
  const [y, m, day] = iso.split('-').map(Number);
  return new Date(y, m - 1, day, 10, 0, 0);
};

describe('liturgiaDoDia e pascoa', () => {
  it('calcula a Páscoa corretamente em data local', () => {
    const p2026 = pascoa(2026);
    expect([p2026.getFullYear(), p2026.getMonth() + 1, p2026.getDate()]).toEqual([2026, 4, 5]);
    const p2027 = pascoa(2027);
    expect([p2027.getFullYear(), p2027.getMonth() + 1, p2027.getDate()]).toEqual([2027, 3, 28]);
  });

  it('2026-11-29 → Advento, roxo (1º Domingo do Advento)', () => {
    const info = liturgiaDoDia(d('2026-11-29'));
    expect(info.tempo).toBe('Advento');
    expect(info.cor).toBe('roxo');
    expect(info.hex).toBe(COR_HEX.roxo);
  });

  it('2026-12-13 → rosa (Domingo Gaudete) e roxo quando usarRosa=false', () => {
    const comRosa = liturgiaDoDia(d('2026-12-13'));
    expect(comRosa.tempo).toBe('Advento');
    expect(comRosa.cor).toBe('rosa');
    expect(comRosa.observacao).toBe('Domingo Gaudete');

    const semRosa = liturgiaDoDia(d('2026-12-13'), { usarRosa: false });
    expect(semRosa.cor).toBe('roxo');
  });

  it('2026-12-25 → Natal, branco', () => {
    const info = liturgiaDoDia(d('2026-12-25'));
    expect(info.tempo).toBe('Natal');
    expect(info.cor).toBe('branco');
  });

  it('2027-01-10 → branco (Batismo) e 2027-01-11 → verde (Tempo Comum)', () => {
    const batismo = liturgiaDoDia(d('2027-01-10'));
    expect(batismo.tempo).toBe('Natal');
    expect(batismo.cor).toBe('branco');

    const comum = liturgiaDoDia(d('2027-01-11'));
    expect(comum.tempo).toBe('Tempo Comum');
    expect(comum.cor).toBe('verde');
  });

  it('2027-02-10 → roxo (Cinzas) e 2027-03-07 → rosa (Laetare)', () => {
    const cinzas = liturgiaDoDia(d('2027-02-10'));
    expect(cinzas.tempo).toBe('Quaresma');
    expect(cinzas.cor).toBe('roxo');

    const laetare = liturgiaDoDia(d('2027-03-07'));
    expect(laetare.tempo).toBe('Quaresma');
    expect(laetare.cor).toBe('rosa');
    expect(laetare.observacao).toBe('Domingo Laetare');
  });

  it('2027-03-21 → vermelho (Ramos) e 2027-03-26 → vermelho (Sexta Santa)', () => {
    const ramos = liturgiaDoDia(d('2027-03-21'));
    expect(ramos.cor).toBe('vermelho');
    expect(ramos.observacao).toBe('Domingo de Ramos');

    const sexta = liturgiaDoDia(d('2027-03-26'));
    expect(sexta.tempo).toBe('Tríduo Pascal');
    expect(sexta.cor).toBe('vermelho');
    expect(sexta.observacao).toBe('Sexta-feira da Paixão');
  });

  it('2027-03-28 → branco (Páscoa) e 2027-05-16 → vermelho (Pentecostes)', () => {
    const pasc = liturgiaDoDia(d('2027-03-28'));
    expect(pasc.tempo).toBe('Páscoa');
    expect(pasc.cor).toBe('branco');

    const pent = liturgiaDoDia(d('2027-05-16'));
    expect(pent.tempo).toBe('Páscoa');
    expect(pent.cor).toBe('vermelho');
    expect(pent.observacao).toBe('Pentecostes');
  });

  it('2027-11-21 → branco (Cristo Rei)', () => {
    const cristoRei = liturgiaDoDia(d('2027-11-21'));
    expect(cristoRei.cor).toBe('branco');
    expect(cristoRei.observacao).toBe('Cristo Rei');
  });
});
