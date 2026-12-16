jest.mock('../../src/models/Anotacao', () => ({
  create: jest.fn(),
  findOne: jest.fn(),
  deleteOne: jest.fn(),
}));
jest.mock('../../src/models/Paciente', () => ({ findOne: jest.fn() }));
jest.mock('../../src/models/Agendamento', () => ({ findOne: jest.fn() }));
jest.mock('../../src/models/Receita', () => ({ updateMany: jest.fn() }));
jest.mock('../../src/models/Atestado', () => ({ updateMany: jest.fn() }));
jest.mock('../../src/models/Usuario', () => ({ findById: jest.fn() }));

const Anotacao = require('../../src/models/Anotacao');
const Paciente = require('../../src/models/Paciente');
const Agendamento = require('../../src/models/Agendamento');
const Receita = require('../../src/models/Receita');
const Atestado = require('../../src/models/Atestado');
const Usuario = require('../../src/models/Usuario');
const {
  criarAnotacao, atualizarAnotacao, removerAnotacao
} = require('../../src/controllers/anotacaoController');

function criarRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

function reqCriar(body, extra = {}) {
  return { body, ownerId: 'o1', usuarioId: 'u1', papel: 'gestor', ...extra };
}

beforeEach(() => {
  jest.resetAllMocks();
  Usuario.findById.mockReturnValue({ select: jest.fn().mockResolvedValue({ nome: 'Dr. Ricardo' }) });
});

describe('criarAnotacao', () => {
  it('exige paciente e texto', async () => {
    const res1 = criarRes();
    await criarAnotacao(reqCriar({ texto: 'x' }), res1);
    expect(res1.status).toHaveBeenCalledWith(400);

    const res2 = criarRes();
    await criarAnotacao(reqCriar({ pacienteId: 'p1', texto: '   ' }), res2);
    expect(res2.status).toHaveBeenCalledWith(400);
    expect(Anotacao.create).not.toHaveBeenCalled();
  });

  it('devolve 404 quando o paciente não é da clínica', async () => {
    Paciente.findOne.mockResolvedValue(null);
    const res = criarRes();
    await criarAnotacao(reqCriar({ pacienteId: 'p9', texto: 'x' }), res);
    expect(Paciente.findOne).toHaveBeenCalledWith({ _id: 'p9', ownerId: 'o1' });
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('grava a anotação com autor e data automáticos', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1' });
    Anotacao.create.mockImplementation(async (dados) => dados);
    const res = criarRes();
    await criarAnotacao(reqCriar({ pacienteId: 'p1', texto: '  Dor no joelho  ' }), res);

    const dados = Anotacao.create.mock.calls[0][0];
    expect(dados).toMatchObject({
      ownerId: 'o1', pacienteId: 'p1', texto: 'Dor no joelho', autorId: 'u1', autorNome: 'Dr. Ricardo',
    });
    expect(dados.criadaEm).toBeInstanceOf(Date);
    expect(dados.agendamentoId).toBeUndefined();
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('copia médico, especialidade e horário da consulta do agendamento', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1' });
    const data = new Date('2026-12-15T14:00:00.000Z');
    Agendamento.findOne.mockResolvedValue({ _id: 'ag1', especialidade: 'Ortopedia', medico: 'Dr. Ricardo', data });
    Anotacao.create.mockImplementation(async (dados) => dados);
    await criarAnotacao(reqCriar({ pacienteId: 'p1', agendamentoId: 'ag1', texto: 'x' }), criarRes());

    expect(Agendamento.findOne).toHaveBeenCalledWith({ _id: 'ag1', ownerId: 'o1' });
    expect(Anotacao.create.mock.calls[0][0]).toMatchObject({
      agendamentoId: 'ag1', especialidade: 'Ortopedia', medico: 'Dr. Ricardo', consultaEm: data,
    });
  });

  it('devolve 404 quando o agendamento não é da clínica', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1' });
    Agendamento.findOne.mockResolvedValue(null);
    const res = criarRes();
    await criarAnotacao(reqCriar({ pacienteId: 'p1', agendamentoId: 'ag9', texto: 'x' }), res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(Anotacao.create).not.toHaveBeenCalled();
  });

  it('limita o texto a 5000 caracteres', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1' });
    Anotacao.create.mockImplementation(async (dados) => dados);
    await criarAnotacao(reqCriar({ pacienteId: 'p1', texto: 'a'.repeat(6000) }), criarRes());
    expect(Anotacao.create.mock.calls[0][0].texto).toHaveLength(5000);
  });

  it('salva mesmo se não achar o nome do usuário', async () => {
    Usuario.findById.mockImplementation(() => { throw new Error('falha'); });
    Paciente.findOne.mockResolvedValue({ _id: 'p1' });
    Anotacao.create.mockImplementation(async (dados) => dados);
    await criarAnotacao(reqCriar({ pacienteId: 'p1', texto: 'x' }), criarRes());
    expect(Anotacao.create.mock.calls[0][0].autorNome).toBe('');
  });

  it('responde 400 com detalhes se o banco falhar', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1' });
    Anotacao.create.mockRejectedValue(new Error('inválido'));
    const res = criarRes();
    await criarAnotacao(reqCriar({ pacienteId: 'p1', texto: 'x' }), res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe('atualizarAnotacao', () => {
  it('o autor altera o texto e marca a edição', async () => {
    const anotacao = { _id: 'a1', autorId: 'u1', texto: 'antigo', save: jest.fn().mockResolvedValue() };
    Anotacao.findOne.mockResolvedValue(anotacao);
    const res = criarRes();
    await atualizarAnotacao({ params: { id: 'a1' }, body: { texto: ' novo ' }, ownerId: 'o1', usuarioId: 'u1' }, res);

    expect(Anotacao.findOne).toHaveBeenCalledWith({ _id: 'a1', ownerId: 'o1' });
    expect(anotacao.texto).toBe('novo');
    expect(anotacao.editadaEm).toBeInstanceOf(Date);
    expect(anotacao.save).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(anotacao);
  });

  it('não deixa outro usuário alterar', async () => {
    const anotacao = { _id: 'a1', autorId: 'u2', save: jest.fn() };
    Anotacao.findOne.mockResolvedValue(anotacao);
    const res = criarRes();
    await atualizarAnotacao({ params: { id: 'a1' }, body: { texto: 'x' }, ownerId: 'o1', usuarioId: 'u1' }, res);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(anotacao.save).not.toHaveBeenCalled();
  });

  it('exige texto', async () => {
    const res = criarRes();
    await atualizarAnotacao({ params: { id: 'a1' }, body: { texto: '  ' }, ownerId: 'o1', usuarioId: 'u1' }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(Anotacao.findOne).not.toHaveBeenCalled();
  });

  it('devolve 404 quando não existe', async () => {
    Anotacao.findOne.mockResolvedValue(null);
    const res = criarRes();
    await atualizarAnotacao({ params: { id: 'a9' }, body: { texto: 'x' }, ownerId: 'o1', usuarioId: 'u1' }, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('responde 500 se o banco falhar', async () => {
    Anotacao.findOne.mockRejectedValue(new Error('banco'));
    const res = criarRes();
    await atualizarAnotacao({ params: { id: 'a1' }, body: { texto: 'x' }, ownerId: 'o1', usuarioId: 'u1' }, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe('removerAnotacao', () => {
  it('o autor exclui e as receitas ligadas continuam no histórico', async () => {
    Anotacao.findOne.mockResolvedValue({ _id: 'a1', autorId: 'u1' });
    const res = criarRes();
    await removerAnotacao({ params: { id: 'a1' }, ownerId: 'o1', usuarioId: 'u1' }, res);

    expect(Receita.updateMany).toHaveBeenCalledWith(
      { ownerId: 'o1', anotacaoId: 'a1' },
      { $set: { anotacaoId: null } }
    );
    expect(Atestado.updateMany).toHaveBeenCalledWith(
      { ownerId: 'o1', anotacaoId: 'a1' },
      { $set: { anotacaoId: null } }
    );
    expect(Anotacao.deleteOne).toHaveBeenCalledWith({ _id: 'a1', ownerId: 'o1' });
    expect(res.json).toHaveBeenCalledWith({ ok: true });
  });

  it('não deixa outro usuário excluir', async () => {
    Anotacao.findOne.mockResolvedValue({ _id: 'a1', autorId: 'u2' });
    const res = criarRes();
    await removerAnotacao({ params: { id: 'a1' }, ownerId: 'o1', usuarioId: 'u1' }, res);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(Anotacao.deleteOne).not.toHaveBeenCalled();
    expect(Receita.updateMany).not.toHaveBeenCalled();
    expect(Atestado.updateMany).not.toHaveBeenCalled();
  });

  it('devolve 404 quando não existe', async () => {
    Anotacao.findOne.mockResolvedValue(null);
    const res = criarRes();
    await removerAnotacao({ params: { id: 'a9' }, ownerId: 'o1', usuarioId: 'u1' }, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('responde 500 se o banco falhar', async () => {
    Anotacao.findOne.mockRejectedValue(new Error('banco'));
    const res = criarRes();
    await removerAnotacao({ params: { id: 'a1' }, ownerId: 'o1', usuarioId: 'u1' }, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});
