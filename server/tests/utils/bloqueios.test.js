const {
  diaDe, acharBloqueio, mensagemBloqueio, normalizarBloqueios,
} = require('../../src/utils/bloqueios');

describe('diaDe', () => {
  it('converte para o dia de São Paulo', () => {
    expect(diaDe('2026-12-25T01:30:00.000Z')).toBe('2026-12-24');
    expect(diaDe('2026-12-24T13:00:00.000Z')).toBe('2026-12-24');
  });
});

describe('acharBloqueio', () => {
  const lista = [
    { inicio: '2026-12-20', fim: '2027-01-05', motivo: 'Férias' },
    { inicio: '2027-02-10', fim: '2027-02-10', motivo: '' },
  ];

  it('acha o bloqueio que contém o dia, inclusive nas pontas', () => {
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

  it('trata bloqueio sem fim como um único dia', () => {
    expect(acharBloqueio([{ inicio: '2026-12-24' }], '2026-12-24')).not.toBeNull();
    expect(acharBloqueio([{ inicio: '2026-12-24' }], '2026-12-25')).toBeNull();
  });
});

describe('mensagemBloqueio', () => {
  it('inclui o motivo quando existe', () => {
    expect(mensagemBloqueio({ motivo: 'Férias' })).toBe('A clínica não atende nesse dia (Férias).');
    expect(mensagemBloqueio({ motivo: '' })).toBe('A clínica não atende nesse dia.');
  });
});

describe('normalizarBloqueios', () => {
  it('ordena, apara o motivo e usa o início como fim quando falta', () => {
    const r = normalizarBloqueios([
      { inicio: '2027-01-10', fim: '2027-01-12', motivo: ' Congresso ' },
      { inicio: '2026-12-24' },
    ]);
    expect(r.lista).toEqual([
      { inicio: '2026-12-24', fim: '2026-12-24', motivo: '' },
      { inicio: '2027-01-10', fim: '2027-01-12', motivo: 'Congresso' },
    ]);
  });

  it('limita o motivo a 120 caracteres', () => {
    const r = normalizarBloqueios([{ inicio: '2026-12-24', motivo: 'x'.repeat(200) }]);
    expect(r.lista[0].motivo).toHaveLength(120);
  });

  it('recusa entrada que não é lista', () => {
    expect(normalizarBloqueios('x').erro).toBeDefined();
    expect(normalizarBloqueios(undefined).erro).toBeDefined();
  });

  it('recusa datas inexistentes, mal formatadas ou invertidas', () => {
    expect(normalizarBloqueios([{ inicio: '2026-02-30' }]).erro).toBeDefined();
    expect(normalizarBloqueios([{ inicio: '24/12/2026' }]).erro).toBeDefined();
    expect(normalizarBloqueios([{}]).erro).toBeDefined();
    expect(normalizarBloqueios([{ inicio: '2026-12-30', fim: '2026-12-20' }]).erro).toBe(
      'A data final do bloqueio não pode ser antes da inicial.'
    );
  });

  it('aceita lista vazia', () => {
    expect(normalizarBloqueios([]).lista).toEqual([]);
  });
});
