import { describe, it, expect } from 'vitest';
import { acharBloqueio, formatarPeriodo, mensagemBloqueio } from '../../src/utils/bloqueios';

const lista = [
  { inicio: '2026-12-20', fim: '2027-01-05', motivo: 'Férias' },
  { inicio: '2027-02-10', fim: '2027-02-10', motivo: '' },
];

describe('acharBloqueio', () => {
  it('acha o período que contém o dia, inclusive nas pontas', () => {
    expect(acharBloqueio(lista, '2026-12-20')).toBe(lista[0]);
    expect(acharBloqueio(lista, '2026-12-31')).toBe(lista[0]);
    expect(acharBloqueio(lista, '2027-01-05')).toBe(lista[0]);
    expect(acharBloqueio(lista, '2027-02-10')).toBe(lista[1]);
  });

  it('devolve null fora dos períodos ou sem lista', () => {
    expect(acharBloqueio(lista, '2026-12-19')).toBeNull();
    expect(acharBloqueio(lista, '2027-01-06')).toBeNull();
    expect(acharBloqueio(undefined, '2026-12-20')).toBeNull();
  });

  it('trata bloqueio sem data final como um dia só', () => {
    expect(acharBloqueio([{ inicio: '2026-12-24' }], '2026-12-24')).not.toBeNull();
    expect(acharBloqueio([{ inicio: '2026-12-24' }], '2026-12-25')).toBeNull();
  });
});

describe('formatarPeriodo', () => {
  it('mostra um dia só ou o intervalo em formato brasileiro', () => {
    expect(formatarPeriodo({ inicio: '2026-12-24', fim: '2026-12-24' })).toBe('24/12/2026');
    expect(formatarPeriodo({ inicio: '2026-12-24' })).toBe('24/12/2026');
    expect(formatarPeriodo({ inicio: '2026-12-20', fim: '2027-01-05' })).toBe('20/12/2026 a 05/01/2027');
  });
});

describe('mensagemBloqueio', () => {
  it('inclui o motivo quando existe', () => {
    expect(mensagemBloqueio({ motivo: 'Férias' })).toBe('A clínica não atende nesse dia (Férias).');
    expect(mensagemBloqueio({ motivo: '' })).toBe('A clínica não atende nesse dia.');
  });
});
