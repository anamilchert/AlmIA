import { describe, it, expect } from 'vitest';
import {
  ehDiaInteiro, bloqueiosDoDia, bloqueioDiaInteiro, bloqueioNoHorario,
  formatarPeriodo, descreverHorario, mensagemBloqueio,
} from '../../src/utils/bloqueios';

const ferias = { inicio: '2026-12-20', fim: '2027-01-05', horaInicio: '', horaFim: '', motivo: 'Férias' };
const tarde = { inicio: '2026-12-22', fim: '2026-12-22', horaInicio: '13:00', horaFim: '18:00', motivo: '' };

describe('ehDiaInteiro', () => {
  it('é dia inteiro quando não há horário', () => {
    expect(ehDiaInteiro(ferias)).toBe(true);
    expect(ehDiaInteiro(tarde)).toBe(false);
  });
});

describe('bloqueiosDoDia', () => {
  it('devolve os bloqueios que cobrem o dia, inclusive nas pontas', () => {
    expect(bloqueiosDoDia([ferias, tarde], '2026-12-22')).toEqual([ferias, tarde]);
    expect(bloqueiosDoDia([ferias], '2026-12-20')).toEqual([ferias]);
    expect(bloqueiosDoDia([ferias], '2027-01-05')).toEqual([ferias]);
    expect(bloqueiosDoDia([ferias], '2026-12-19')).toEqual([]);
    expect(bloqueiosDoDia([ferias], '2027-01-06')).toEqual([]);
  });

  it('aceita lista ausente e bloqueio sem data final', () => {
    expect(bloqueiosDoDia(undefined, '2026-12-22')).toEqual([]);
    expect(bloqueiosDoDia([{ inicio: '2026-12-24' }], '2026-12-24')).toHaveLength(1);
    expect(bloqueiosDoDia([{ inicio: '2026-12-24' }], '2026-12-25')).toHaveLength(0);
  });
});

describe('bloqueioDiaInteiro', () => {
  it('só considera bloqueios de dia inteiro', () => {
    expect(bloqueioDiaInteiro([ferias], '2026-12-25')).toBe(ferias);
    expect(bloqueioDiaInteiro([tarde], '2026-12-22')).toBeNull();
    expect(bloqueioDiaInteiro([], '2026-12-22')).toBeNull();
  });
});

describe('bloqueioNoHorario', () => {
  it('dia inteiro vale para qualquer horário', () => {
    expect(bloqueioNoHorario([ferias], '2026-12-25', '08:00')).toBe(ferias);
  });

  it('bloqueio parcial vale só dentro da faixa', () => {
    expect(bloqueioNoHorario([tarde], '2026-12-22', '12:30')).toBeNull();
    expect(bloqueioNoHorario([tarde], '2026-12-22', '13:00')).toBe(tarde);
    expect(bloqueioNoHorario([tarde], '2026-12-22', '17:30')).toBe(tarde);
    expect(bloqueioNoHorario([tarde], '2026-12-22', '18:00')).toBeNull();
    expect(bloqueioNoHorario([tarde], '2026-12-23', '14:00')).toBeNull();
  });

  it('ignora hora inválida e considera a duração', () => {
    expect(bloqueioNoHorario([tarde], '2026-12-22', 'xx')).toBeNull();
    expect(bloqueioNoHorario([tarde], '2026-12-22', '12:30', 60)).toBe(tarde);
  });
});

describe('textos', () => {
  it('formatarPeriodo mostra um dia ou o intervalo em formato brasileiro', () => {
    expect(formatarPeriodo({ inicio: '2026-12-24', fim: '2026-12-24' })).toBe('24/12/2026');
    expect(formatarPeriodo({ inicio: '2026-12-24' })).toBe('24/12/2026');
    expect(formatarPeriodo(ferias)).toBe('20/12/2026 a 05/01/2027');
  });

  it('descreverHorario', () => {
    expect(descreverHorario(ferias)).toBe('Dia inteiro');
    expect(descreverHorario(tarde)).toBe('das 13:00 às 18:00');
  });

  it('mensagemBloqueio para dia inteiro e para horário', () => {
    expect(mensagemBloqueio(ferias)).toBe('A clínica não atende nesse dia (Férias).');
    expect(mensagemBloqueio({ ...ferias, motivo: '' })).toBe('A clínica não atende nesse dia.');
    expect(mensagemBloqueio(tarde)).toBe('A agenda está bloqueada das 13:00 às 18:00.');
    expect(mensagemBloqueio({ ...tarde, motivo: 'Cirurgia' })).toBe('A agenda está bloqueada das 13:00 às 18:00 (Cirurgia).');
  });
});
