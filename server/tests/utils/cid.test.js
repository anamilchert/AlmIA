const {
  normalizar, normalizarCodigo, codigoValido, obterCid, buscarCids, cidsComuns, COMUNS,
} = require('../../src/utils/cid');

describe('normalizar', () => {
  it('tira acento, caixa e espaços das pontas', () => {
    expect(normalizar('  Diarréia  ')).toBe('diarreia');
    expect(normalizar(null)).toBe('');
  });
});

describe('normalizarCodigo e codigoValido', () => {
  it('coloca o ponto no código de quatro caracteres', () => {
    expect(normalizarCodigo('m545')).toBe('M54.5');
    expect(normalizarCodigo(' j06.9 ')).toBe('J06.9');
    expect(normalizarCodigo('J06')).toBe('J06');
  });

  it('valida o formato do código', () => {
    expect(codigoValido('J06.9')).toBe(true);
    expect(codigoValido('m545')).toBe(true);
    expect(codigoValido('J06')).toBe(true);
    expect(codigoValido('abc')).toBe(false);
    expect(codigoValido('')).toBe(false);
  });
});

describe('obterCid', () => {
  it('acha pelo código com ou sem ponto', () => {
    expect(obterCid('M54.5')).toEqual({ codigo: 'M54.5', descricao: 'Dor lombar baixa' });
    expect(obterCid('m545')).toEqual({ codigo: 'M54.5', descricao: 'Dor lombar baixa' });
  });

  it('devolve null para código que não existe', () => {
    expect(obterCid('ZZZ.9')).toBeNull();
    expect(obterCid('')).toBeNull();
  });
});

describe('buscarCids', () => {
  it('acha pela doença, sem depender de acento nem de caixa', () => {
    const codigos = buscarCids('DIARREIA').map((c) => c.codigo);
    expect(codigos).toContain('A09');
  });

  it('acha por várias palavras em qualquer ordem', () => {
    expect(buscarCids('lombar dor').map((c) => c.codigo)).toContain('M54.5');
  });

  it('acha pelo código, com ou sem ponto, com o código exato primeiro', () => {
    expect(buscarCids('M54.5')[0].codigo).toBe('M54.5');
    expect(buscarCids('m545')[0].codigo).toBe('M54.5');
  });

  it('código parcial lista a categoria antes das subcategorias', () => {
    const codigos = buscarCids('J06').map((c) => c.codigo);
    expect(codigos.slice(0, 2)).toEqual(['J06', 'J06.0']);
  });

  it('respeita o limite', () => {
    expect(buscarCids('dor', { limite: 5 })).toHaveLength(5);
  });

  it('devolve vazio para consulta vazia ou sem resultado', () => {
    expect(buscarCids('')).toEqual([]);
    expect(buscarCids('   ')).toEqual([]);
    expect(buscarCids('zzzzzzzz')).toEqual([]);
  });

  it('só devolve código e descrição', () => {
    expect(Object.keys(buscarCids('enxaqueca')[0]).sort()).toEqual(['codigo', 'descricao']);
  });

  it('os CIDs mais usados da clínica sobem na lista', () => {
    const base = buscarCids('lombar').map((c) => c.codigo);
    const fora = base.find((c) => c !== base[0]);
    const com = buscarCids('lombar', { usos: { [fora]: 50 } }).map((c) => c.codigo);
    expect(com[0]).toBe(fora);
  });
});

describe('cidsComuns', () => {
  it('todos os comuns existem na lista oficial', () => {
    expect(cidsComuns()).toHaveLength(COMUNS.length);
  });
});
