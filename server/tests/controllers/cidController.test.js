jest.mock('../../src/models/CidUso', () => ({
  find: jest.fn(),
  updateOne: jest.fn(),
}));

const CidUso = require('../../src/models/CidUso');
const { buscarCid, registrarUsoCid } = require('../../src/controllers/cidController');

function criarRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

function consultaDe(lista) {
  const chain = {};
  chain.sort = jest.fn().mockReturnValue(chain);
  chain.limit = jest.fn().mockReturnValue(chain);
  chain.lean = jest.fn().mockResolvedValue(lista);
  return chain;
}

beforeEach(() => jest.resetAllMocks());

describe('buscarCid', () => {
  it('sem texto devolve os mais usados da clínica primeiro', async () => {
    CidUso.find.mockReturnValue(consultaDe([
      { codigo: 'M54.5', usos: 9 },
      { codigo: 'J06.9', usos: 4 },
    ]));
    const res = criarRes();

    await buscarCid({ query: {}, ownerId: 'o1' }, res);

    const corpo = res.json.mock.calls[0][0];
    expect(CidUso.find).toHaveBeenCalledWith({ ownerId: 'o1' });
    expect(corpo.recomendados).toBe(true);
    expect(corpo.resultados.slice(0, 2)).toEqual([
      { codigo: 'M54.5', descricao: 'Dor lombar baixa', usos: 9 },
      expect.objectContaining({ codigo: 'J06.9', usos: 4 }),
    ]);
    expect(corpo.resultados).toHaveLength(8);
    expect(corpo.resultados.filter((c) => c.codigo === 'M54.5')).toHaveLength(1);
  });

  it('sem histórico completa com os CIDs comuns', async () => {
    CidUso.find.mockReturnValue(consultaDe([]));
    const res = criarRes();

    await buscarCid({ query: { q: '  ' }, ownerId: 'o1' }, res);

    const corpo = res.json.mock.calls[0][0];
    expect(corpo.recomendados).toBe(true);
    expect(corpo.resultados).toHaveLength(8);
    expect(corpo.resultados[0]).toEqual({ codigo: 'J00', descricao: expect.any(String) });
  });

  it('com texto busca na lista e usa o histórico para ordenar', async () => {
    CidUso.find.mockReturnValue(consultaDe([{ codigo: 'M54.5', usos: 7 }]));
    const res = criarRes();

    await buscarCid({ query: { q: 'lombar' }, ownerId: 'o1' }, res);

    const corpo = res.json.mock.calls[0][0];
    expect(corpo.recomendados).toBe(false);
    expect(corpo.resultados[0].codigo).toBe('M54.5');
    expect(corpo.resultados.length).toBeLessThanOrEqual(15);
  });

  it('responde 500 quando o banco falha', async () => {
    CidUso.find.mockImplementation(() => { throw new Error('banco'); });
    const res = criarRes();
    await buscarCid({ query: {}, ownerId: 'o1' }, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe('registrarUsoCid', () => {
  it('soma um uso do CID para a clínica', async () => {
    CidUso.updateOne.mockResolvedValue({});
    await expect(registrarUsoCid('o1', 'm545')).resolves.toBe(true);

    expect(CidUso.updateOne).toHaveBeenCalledWith(
      { ownerId: 'o1', codigo: 'M54.5' },
      { $inc: { usos: 1 }, $set: { descricao: 'Dor lombar baixa', ultimoUsoEm: expect.any(Date) } },
      { upsert: true }
    );
  });

  it('ignora código que não está na lista oficial', async () => {
    await expect(registrarUsoCid('o1', 'ZZZ.9')).resolves.toBe(false);
    expect(CidUso.updateOne).not.toHaveBeenCalled();
  });
});
