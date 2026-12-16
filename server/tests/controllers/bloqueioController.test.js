jest.mock('../../src/models/Bloqueio', () => ({
  find: jest.fn(),
  create: jest.fn(),
  findOneAndDelete: jest.fn(),
}));

const Bloqueio = require('../../src/models/Bloqueio');
const { listarBloqueios, criarBloqueio, removerBloqueio } = require('../../src/controllers/bloqueioController');

function criarRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.useFakeTimers({ now: new Date('2026-12-16T15:00:00Z') });
});
afterEach(() => jest.useRealTimers());

describe('listarBloqueios', () => {
  it('lista os bloqueios da clínica em ordem', async () => {
    const sort = jest.fn().mockResolvedValue([{ inicio: '2026-12-24' }]);
    Bloqueio.find.mockReturnValue({ sort });
    const res = criarRes();
    await listarBloqueios({ ownerId: 'o1' }, res);
    expect(Bloqueio.find).toHaveBeenCalledWith({ ownerId: 'o1' });
    expect(sort).toHaveBeenCalledWith({ inicio: 1, horaInicio: 1 });
    expect(res.json).toHaveBeenCalledWith([{ inicio: '2026-12-24' }]);
  });

  it('responde 500 se o banco falhar', async () => {
    Bloqueio.find.mockImplementation(() => { throw new Error('banco'); });
    const res = criarRes();
    await listarBloqueios({ ownerId: 'o1' }, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe('criarBloqueio', () => {
  it('cria um bloqueio de dia inteiro', async () => {
    Bloqueio.create.mockResolvedValue({ _id: 'b1' });
    const res = criarRes();
    await criarBloqueio(
      { ownerId: 'o1', usuarioId: 'u1', body: { inicio: '2026-12-24', motivo: 'Natal' } },
      res
    );
    expect(Bloqueio.create).toHaveBeenCalledWith({
      inicio: '2026-12-24', fim: '2026-12-24', horaInicio: '', horaFim: '', motivo: 'Natal',
      ownerId: 'o1', criadoPorId: 'u1',
    });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ _id: 'b1' });
  });

  it('cria um bloqueio só de horário', async () => {
    Bloqueio.create.mockResolvedValue({});
    await criarBloqueio(
      { ownerId: 'o1', body: { inicio: '2026-12-22', horaInicio: '13:00', horaFim: '18:00' } },
      criarRes()
    );
    expect(Bloqueio.create.mock.calls[0][0]).toMatchObject({ horaInicio: '13:00', horaFim: '18:00', criadoPorId: '' });
  });

  it('aceita bloqueio que termina hoje', async () => {
    Bloqueio.create.mockResolvedValue({});
    const res = criarRes();
    await criarBloqueio({ ownerId: 'o1', body: { inicio: '2026-12-10', fim: '2026-12-16' } }, res);
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('recusa dados inválidos com 400', async () => {
    const res = criarRes();
    await criarBloqueio({ ownerId: 'o1', body: { inicio: 'amanhã' } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ erro: 'Informe uma data válida.' });
    expect(Bloqueio.create).not.toHaveBeenCalled();
  });

  it('recusa bloqueio de dias que já passaram', async () => {
    const res = criarRes();
    await criarBloqueio({ ownerId: 'o1', body: { inicio: '2026-12-10', fim: '2026-12-15' } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ erro: 'Não dá para bloquear dias que já passaram.' });
    expect(Bloqueio.create).not.toHaveBeenCalled();
  });

  it('responde 500 se o banco falhar', async () => {
    Bloqueio.create.mockRejectedValue(new Error('banco'));
    const res = criarRes();
    await criarBloqueio({ ownerId: 'o1', body: { inicio: '2026-12-24' } }, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe('removerBloqueio', () => {
  it('remove só da própria clínica', async () => {
    Bloqueio.findOneAndDelete.mockResolvedValue({ _id: 'b1' });
    const res = criarRes();
    await removerBloqueio({ ownerId: 'o1', params: { id: 'b1' } }, res);
    expect(Bloqueio.findOneAndDelete).toHaveBeenCalledWith({ _id: 'b1', ownerId: 'o1' });
    expect(res.json).toHaveBeenCalledWith({ ok: true });
  });

  it('retorna 404 quando não existe', async () => {
    Bloqueio.findOneAndDelete.mockResolvedValue(null);
    const res = criarRes();
    await removerBloqueio({ ownerId: 'o1', params: { id: 'x' } }, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('responde 500 se o banco falhar', async () => {
    Bloqueio.findOneAndDelete.mockRejectedValue(new Error('banco'));
    const res = criarRes();
    await removerBloqueio({ ownerId: 'o1', params: { id: 'b1' } }, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});
