const {
  diaDe, horaDe, ehDiaInteiro, bloqueioDiaInteiro, bloqueioNoHorario,
  mensagemBloqueio, formatarPeriodoBloqueio, normalizarBloqueio,
} = require('../../src/utils/bloqueios');

const ferias = { inicio: '2026-12-20', fim: '2027-01-05', horaInicio: '', horaFim: '', motivo: 'Férias' };
const tarde = { inicio: '2026-12-22', fim: '2026-12-22', horaInicio: '13:00', horaFim: '18:00', motivo: '' };

describe('diaDe e horaDe', () => {
  it('convertem para o fuso de São Paulo', () => {
    expect(diaDe('2026-12-25T01:30:00.000Z')).toBe('2026-12-24');
    expect(horaDe('2026-12-25T01:30:00.000Z')).toBe('22:30');
    expect(horaDe('2026-12-24T03:00:00.000Z')).toBe('00:00');
  });
});

describe('ehDiaInteiro', () => {
  it('é dia inteiro quando não há horário', () => {
    expect(ehDiaInteiro(ferias)).toBe(true);
    expect(ehDiaInteiro(tarde)).toBe(false);
  });
});

describe('bloqueioDiaInteiro', () => {
  it('acha só bloqueios de dia inteiro que cobrem o dia, inclusive nas pontas', () => {
    expect(bloqueioDiaInteiro([ferias], '2026-12-20')).toBe(ferias);
    expect(bloqueioDiaInteiro([ferias], '2027-01-05')).toBe(ferias);
    expect(bloqueioDiaInteiro([ferias], '2026-12-19')).toBeNull();
    expect(bloqueioDiaInteiro([ferias], '2027-01-06')).toBeNull();
  });

  it('ignora bloqueio parcial e lista vazia', () => {
    expect(bloqueioDiaInteiro([tarde], '2026-12-22')).toBeNull();
    expect(bloqueioDiaInteiro(undefined, '2026-12-22')).toBeNull();
  });
});

describe('bloqueioNoHorario', () => {
  it('bloqueio de dia inteiro vale para qualquer horário', () => {
    expect(bloqueioNoHorario([ferias], '2026-12-25', '08:00')).toBe(ferias);
  });

  it('bloqueio parcial vale só dentro da faixa', () => {
    expect(bloqueioNoHorario([tarde], '2026-12-22', '12:30')).toBeNull();
    expect(bloqueioNoHorario([tarde], '2026-12-22', '13:00')).toBe(tarde);
    expect(bloqueioNoHorario([tarde], '2026-12-22', '17:30')).toBe(tarde);
    expect(bloqueioNoHorario([tarde], '2026-12-22', '12:00')).toBeNull();
    expect(bloqueioNoHorario([tarde], '2026-12-22', '18:00')).toBeNull();
    expect(bloqueioNoHorario([tarde], '2026-12-22', '09:00')).toBeNull();
  });

  it('não vale em outros dias nem com hora inválida', () => {
    expect(bloqueioNoHorario([tarde], '2026-12-23', '14:00')).toBeNull();
    expect(bloqueioNoHorario([tarde], '2026-12-22', 'xx')).toBeNull();
    expect(bloqueioNoHorario(undefined, '2026-12-22', '14:00')).toBeNull();
  });

  it('considera a duração do atendimento', () => {
    expect(bloqueioNoHorario([tarde], '2026-12-22', '12:30', 60)).toBe(tarde);
  });

  it('período com horário vale em cada dia da faixa', () => {
    const multi = { inicio: '2026-12-22', fim: '2026-12-24', horaInicio: '08:00', horaFim: '10:00', motivo: '' };
    expect(bloqueioNoHorario([multi], '2026-12-23', '09:00')).toBe(multi);
    expect(bloqueioNoHorario([multi], '2026-12-23', '10:00')).toBeNull();
  });
});

describe('mensagens', () => {
  it('mensagemBloqueio para dia inteiro, com e sem motivo', () => {
    expect(mensagemBloqueio(ferias)).toBe('A clínica não atende nesse dia (Férias).');
    expect(mensagemBloqueio({ ...ferias, motivo: '' })).toBe('A clínica não atende nesse dia.');
  });

  it('mensagemBloqueio para horário', () => {
    expect(mensagemBloqueio(tarde)).toBe('A agenda está bloqueada das 13:00 às 18:00.');
    expect(mensagemBloqueio({ ...tarde, motivo: 'Cirurgia' })).toBe('A agenda está bloqueada das 13:00 às 18:00 (Cirurgia).');
  });

  it('formatarPeriodoBloqueio', () => {
    expect(formatarPeriodoBloqueio(ferias)).toBe('2026-12-20 a 2027-01-05 (Férias)');
    expect(formatarPeriodoBloqueio(tarde)).toBe('2026-12-22 das 13:00 às 18:00');
    expect(formatarPeriodoBloqueio({ inicio: '2026-12-24' })).toBe('2026-12-24');
  });
});

describe('normalizarBloqueio', () => {
  it('normaliza um dia inteiro e usa o início como fim quando falta', () => {
    expect(normalizarBloqueio({ inicio: '2026-12-24', motivo: '  Natal ' }).bloqueio).toEqual({
      inicio: '2026-12-24', fim: '2026-12-24', horaInicio: '', horaFim: '', motivo: 'Natal',
    });
  });

  it('aceita horário parcial', () => {
    expect(normalizarBloqueio({ inicio: '2026-12-22', horaInicio: '13:00', horaFim: '18:00' }).bloqueio).toMatchObject({
      horaInicio: '13:00', horaFim: '18:00',
    });
  });

  it('limita o motivo a 120 caracteres', () => {
    expect(normalizarBloqueio({ inicio: '2026-12-24', motivo: 'x'.repeat(200) }).bloqueio.motivo).toHaveLength(120);
  });

  it('recusa datas inexistentes, mal formatadas ou invertidas', () => {
    expect(normalizarBloqueio({ inicio: '2026-02-30' }).erro).toBeDefined();
    expect(normalizarBloqueio({ inicio: '24/12/2026' }).erro).toBeDefined();
    expect(normalizarBloqueio({}).erro).toBeDefined();
    expect(normalizarBloqueio(undefined).erro).toBeDefined();
    expect(normalizarBloqueio({ inicio: '2026-12-30', fim: '2026-12-20' }).erro).toBe(
      'A data final não pode ser antes da inicial.'
    );
  });

  it('recusa horário incompleto, inválido ou invertido', () => {
    expect(normalizarBloqueio({ inicio: '2026-12-22', horaInicio: '13:00' }).erro).toBe('Informe o horário de início e de fim.');
    expect(normalizarBloqueio({ inicio: '2026-12-22', horaInicio: '25:00', horaFim: '26:00' }).erro).toBeDefined();
    expect(normalizarBloqueio({ inicio: '2026-12-22', horaInicio: '18:00', horaFim: '13:00' }).erro).toBe(
      'O horário final precisa ser depois do inicial.'
    );
    expect(normalizarBloqueio({ inicio: '2026-12-22', horaInicio: '13:00', horaFim: '13:00' }).erro).toBeDefined();
  });
});
