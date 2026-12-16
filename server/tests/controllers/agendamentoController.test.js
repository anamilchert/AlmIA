jest.mock('../../src/models/Agendamento', () => ({
  find: jest.fn(),
  create: jest.fn(),
  findOneAndUpdate: jest.fn(),
  findOneAndDelete: jest.fn(),
  findOne: jest.fn(),
}));

jest.mock('../../src/models/Paciente', () => ({ findOne: jest.fn(), create: jest.fn() }));
jest.mock('../../src/models/Bloqueio', () => ({ find: jest.fn() }));
jest.mock('../../src/controllers/pacienteController', () => ({ buscarPacientePorTelefone: jest.fn() }));
jest.mock('../../src/services/finalizarAgendamentos', () => ({
  finalizarAgendamentosVencidos: jest.fn(),
}));
const { finalizarAgendamentosVencidos } = require('../../src/services/finalizarAgendamentos');

const Agendamento = require('../../src/models/Agendamento');
const Paciente = require('../../src/models/Paciente');
const Bloqueio = require('../../src/models/Bloqueio');
const { buscarPacientePorTelefone } = require('../../src/controllers/pacienteController');
const {
  listarAgendamentos, criarAgendamento, atualizarStatus, removerAgendamento, obterPacienteDoAgendamento
} = require('../../src/controllers/agendamentoController');

function criarRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

beforeEach(() => jest.resetAllMocks());

describe('listarAgendamentos', () => {
  it('lista ordenado por data', async () => {
    const sort = jest.fn().mockResolvedValue([{ nome: 'Ana' }]);
    Agendamento.find.mockReturnValue({ sort });
    const res = criarRes();
    await listarAgendamentos({ query: {}, ownerId: 'owner-teste-001' }, res);
    expect(Agendamento.find).toHaveBeenCalledWith({ ownerId: 'owner-teste-001' });
    expect(sort).toHaveBeenCalledWith({ data: 1 });
    expect(res.json).toHaveBeenCalledWith([{ nome: 'Ana' }]);
  });

  it('aplica filtros de status e período', async () => {
    const sort = jest.fn().mockResolvedValue([]);
    Agendamento.find.mockReturnValue({ sort });
    await listarAgendamentos(
      { query: { status: 'pendente', inicio: '2026-11-01', fim: '2026-11-30' } },
      criarRes()
    );
    const filtro = Agendamento.find.mock.calls[0][0];
    expect(filtro.status).toBe('pendente');
    expect(filtro.data.$gte).toEqual(new Date('2026-11-01'));
    expect(filtro.data.$lte).toEqual(new Date('2026-11-30'));
  });

  it('retorna 500 em caso de erro', async () => {
    Agendamento.find.mockImplementation(() => { throw new Error('falha'); });
    const res = criarRes();
    await listarAgendamentos({ query: {} }, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });

  it('lista mesmo se a finalização automática falhar', async () => {
    finalizarAgendamentosVencidos.mockRejectedValue(new Error('falha'));
    const sort = jest.fn().mockResolvedValue([]);
    Agendamento.find.mockReturnValue({ sort });
    const res = criarRes();
    await listarAgendamentos({ query: {} }, res);
    expect(res.json).toHaveBeenCalledWith([]);
  });
});

describe('criarAgendamento', () => {
  it('cria com sucesso', async () => {
    Agendamento.create.mockResolvedValue({ _id: '1' });
    const res = criarRes();
    await criarAgendamento(
      { body: { nome: 'Ana', especialidade: 'Ortopedia', data: '2026-11-24T10:00' } },
      res
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('recusa data dentro de um dia bloqueado', async () => {
    Bloqueio.find.mockResolvedValue([
      { inicio: '2026-12-20', fim: '2027-01-05', horaInicio: '', horaFim: '', motivo: 'Férias' },
    ]);
    const res = criarRes();
    await criarAgendamento(
      { ownerId: 'o1', body: { nome: 'Ana', especialidade: 'Ortopedia', data: '2026-12-24T13:00:00.000Z' } },
      res
    );
    expect(Bloqueio.find).toHaveBeenCalledWith({
      ownerId: 'o1', inicio: { $lte: '2026-12-24' }, fim: { $gte: '2026-12-24' },
    });
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({ erro: 'A clínica não atende nesse dia (Férias).' });
    expect(Agendamento.create).not.toHaveBeenCalled();
  });

  it('recusa horário dentro de um bloqueio parcial', async () => {
    Bloqueio.find.mockResolvedValue([
      { inicio: '2026-12-22', fim: '2026-12-22', horaInicio: '13:00', horaFim: '18:00', motivo: '' },
    ]);
    const res = criarRes();
    await criarAgendamento(
      { ownerId: 'o1', body: { nome: 'Ana', especialidade: 'Ortopedia', data: '2026-12-22T17:00:00.000Z' } },
      res
    );
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({ erro: 'A agenda está bloqueada das 13:00 às 18:00.' });
  });

  it('aceita horário fora do bloqueio parcial', async () => {
    Bloqueio.find.mockResolvedValue([
      { inicio: '2026-12-22', fim: '2026-12-22', horaInicio: '13:00', horaFim: '18:00', motivo: '' },
    ]);
    Agendamento.create.mockResolvedValue({ _id: '1' });
    const res = criarRes();
    await criarAgendamento(
      { ownerId: 'o1', body: { nome: 'Ana', especialidade: 'Ortopedia', data: '2026-12-22T12:00:00.000Z' } },
      res
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('usa o dia local de São Paulo para checar o bloqueio', async () => {
    Bloqueio.find.mockResolvedValue([{ inicio: '2026-12-24', fim: '2026-12-24', horaInicio: '', horaFim: '', motivo: '' }]);
    const res = criarRes();
    await criarAgendamento(
      { ownerId: 'o1', body: { nome: 'Ana', especialidade: 'Ortopedia', data: '2026-12-25T01:30:00.000Z' } },
      res
    );
    expect(Bloqueio.find.mock.calls[0][0].inicio).toEqual({ $lte: '2026-12-24' });
    expect(res.status).toHaveBeenCalledWith(409);
  });

  it('retorna 400 sem campos obrigatórios', async () => {
    const res = criarRes();
    await criarAgendamento({ body: { nome: 'Ana' } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(Agendamento.create).not.toHaveBeenCalled();
  });

  it('retorna 400 se a criação falhar', async () => {
    Agendamento.create.mockRejectedValue(new Error('invalido'));
    const res = criarRes();
    await criarAgendamento(
      { body: { nome: 'Ana', especialidade: 'Ortopedia', data: 'x' } },
      res
    );
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe('atualizarStatus', () => {
  it('atualiza o status', async () => {
    Agendamento.findOneAndUpdate.mockResolvedValue({ status: 'confirmado' });
    const res = criarRes();
    await atualizarStatus({ params: { id: '1' }, body: { status: 'confirmado' } }, res);
    expect(res.json).toHaveBeenCalledWith({ status: 'confirmado' });
  });

  it('retorna 400 para status inválido', async () => {
    const res = criarRes();
    await atualizarStatus({ params: { id: '1' }, body: { status: 'xyz' } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('retorna 404 se não existir', async () => {
    Agendamento.findOneAndUpdate.mockResolvedValue(null);
    const res = criarRes();
    await atualizarStatus({ params: { id: '1' }, body: { status: 'cancelado' } }, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('retorna 500 em caso de erro', async () => {
    Agendamento.findOneAndUpdate.mockRejectedValue(new Error('falha'));
    const res = criarRes();
    await atualizarStatus({ params: { id: '1' }, body: { status: 'cancelado' } }, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe('removerAgendamento', () => {
  it('exclui o agendamento', async () => {
    Agendamento.findOneAndDelete.mockResolvedValue({ _id: '1' });
    const res = criarRes();
    await removerAgendamento({ params: { id: '1' } }, res);
    expect(res.json).toHaveBeenCalledWith({ ok: true });
  });

  it('retorna 404 se não existir', async () => {
    Agendamento.findOneAndDelete.mockResolvedValue(null);
    const res = criarRes();
    await removerAgendamento({ params: { id: '1' } }, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('retorna 500 em caso de erro', async () => {
    Agendamento.findOneAndDelete.mockRejectedValue(new Error('falha'));
    const res = criarRes();
    await removerAgendamento({ params: { id: '1' } }, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe('obterPacienteDoAgendamento', () => {
  const req = { params: { id: 'ag1' }, ownerId: 'o1' };

  it('devolve 404 quando o agendamento não existe', async () => {
    Agendamento.findOne.mockResolvedValue(null);
    const res = criarRes();
    await obterPacienteDoAgendamento(req, res);
    expect(Agendamento.findOne).toHaveBeenCalledWith({ _id: 'ag1', ownerId: 'o1' });
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('usa o paciente já ligado ao agendamento', async () => {
    const ag = { pacienteId: 'p1', nome: 'Ana', save: jest.fn() };
    Agendamento.findOne.mockResolvedValue(ag);
    Paciente.findOne.mockResolvedValue({ _id: 'p1' });
    const res = criarRes();
    await obterPacienteDoAgendamento(req, res);
    expect(Paciente.findOne).toHaveBeenCalledWith({ _id: 'p1', ownerId: 'o1' });
    expect(res.json).toHaveBeenCalledWith({ pacienteId: 'p1' });
    expect(ag.save).not.toHaveBeenCalled();
    expect(Paciente.create).not.toHaveBeenCalled();
  });

  it('acha o paciente pelo telefone e liga ao agendamento', async () => {
    const ag = { pacienteId: null, nome: 'Ana', telefone: '5547999999999', save: jest.fn() };
    Agendamento.findOne.mockResolvedValue(ag);
    buscarPacientePorTelefone.mockResolvedValue({ _id: 'p2' });
    const res = criarRes();
    await obterPacienteDoAgendamento(req, res);
    expect(buscarPacientePorTelefone).toHaveBeenCalledWith('5547999999999', 'o1');
    expect(ag.pacienteId).toBe('p2');
    expect(ag.save).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ pacienteId: 'p2' });
  });

  it('cadastra o paciente quando não existe', async () => {
    const ag = { pacienteId: null, nome: 'Ana Nova', telefone: '', save: jest.fn() };
    Agendamento.findOne.mockResolvedValue(ag);
    Paciente.create.mockResolvedValue({ _id: 'p3' });
    const res = criarRes();
    await obterPacienteDoAgendamento(req, res);
    expect(buscarPacientePorTelefone).not.toHaveBeenCalled();
    expect(Paciente.create).toHaveBeenCalledWith({ ownerId: 'o1', nome: 'Ana Nova', telefone: '', consultas: [] });
    expect(ag.pacienteId).toBe('p3');
    expect(res.json).toHaveBeenCalledWith({ pacienteId: 'p3' });
  });

  it('responde 500 se o banco falhar', async () => {
    Agendamento.findOne.mockRejectedValue(new Error('banco'));
    const res = criarRes();
    await obterPacienteDoAgendamento(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});
