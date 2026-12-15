jest.mock('../../src/models/Receita', () => ({
  find: jest.fn(),
  create: jest.fn(),
  findOneAndUpdate: jest.fn(),
}));

jest.mock('../../src/models/Paciente', () => ({
  findOne: jest.fn(),
}));

jest.mock('../../src/models/Anotacao', () => ({
  findOne: jest.fn(),
}));

const Receita = require('../../src/models/Receita');
const Paciente = require('../../src/models/Paciente');
const Anotacao = require('../../src/models/Anotacao');
const {
  listarReceitas, criarReceita, cancelarReceita, validarReceita, limparItens
} = require('../../src/controllers/receitaController');

function criarRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

const item = { medicamento: 'Dipirona 500mg', posologia: '1 comprimido a cada 6 horas', quantidade: '1 caixa' };

function corpoSimples(extra = {}) {
  return { pacienteId: 'p1', tipo: 'simples', medico: 'Dr. Ricardo', itens: [item], ...extra };
}

const ENDERECO = {
  cep: '89201-100', rua: 'Rua A', numero: '10', complemento: '', bairro: 'Centro', cidade: 'Joinville', estado: 'SC',
};

function corpoControlado(extra = {}) {
  return corpoSimples({
    tipo: 'controle_especial',
    crm: 'CRM/SC 12345',
    pacienteEndereco: ENDERECO,
    ...extra,
  });
}

beforeEach(() => jest.resetAllMocks());

describe('limparItens', () => {
  it('remove itens vazios e apara os textos', () => {
    expect(
      limparItens([{ medicamento: ' Dipirona ', posologia: ' 1x ', quantidade: ' ' }, {}, null])
    ).toEqual([{ medicamento: 'Dipirona', posologia: '1x', quantidade: '' }]);
  });

  it('devolve lista vazia quando não é array', () => {
    expect(limparItens(undefined)).toEqual([]);
  });
});

describe('validarReceita', () => {
  it('aceita receita simples completa', () => {
    expect(validarReceita({ ...corpoSimples(), itens: [item] })).toBe('');
  });

  it('recusa tipo inválido', () => {
    expect(validarReceita({ ...corpoSimples({ tipo: 'azul' }), itens: [item] })).toBe(
      'Tipo de receita inválido.'
    );
  });

  it('exige médico', () => {
    expect(validarReceita({ ...corpoSimples({ medico: ' ' }), itens: [item] })).toBe('Informe o médico.');
  });

  it('exige ao menos um medicamento', () => {
    expect(validarReceita({ ...corpoSimples(), itens: [] })).toBe('Adicione ao menos um medicamento.');
  });

  it('exige nome e posologia em cada medicamento', () => {
    expect(
      validarReceita({ ...corpoSimples(), itens: [{ medicamento: 'X', posologia: '', quantidade: '' }] })
    ).toBe('Cada medicamento precisa de nome e posologia.');
  });

  it('controle especial exige CRM', () => {
    expect(validarReceita({ ...corpoControlado({ crm: '' }), itens: [item] })).toMatch(/CRM/);
  });

  it('controle especial exige endereço completo do paciente', () => {
    expect(validarReceita({ ...corpoControlado({ pacienteEndereco: {} }), itens: [item] })).toMatch(
      /endereço/
    );
    expect(
      validarReceita({ ...corpoControlado({ pacienteEndereco: { ...ENDERECO, numero: '' } }), itens: [item] })
    ).toMatch(/endereço/);
    expect(
      validarReceita({ ...corpoControlado({ pacienteEndereco: { ...ENDERECO, estado: '' } }), itens: [item] })
    ).toMatch(/endereço/);
  });

  it('controle especial exige quantidade em cada medicamento', () => {
    expect(
      validarReceita({ ...corpoControlado(), itens: [{ ...item, quantidade: '' }] })
    ).toMatch(/quantidade/);
  });

  it('aceita controle especial completo', () => {
    expect(validarReceita({ ...corpoControlado(), itens: [item] })).toBe('');
  });
});

describe('listarReceitas', () => {
  it('lista da mais recente para a mais antiga, só do dono', async () => {
    const sort = jest.fn().mockResolvedValue([{ pacienteNome: 'Ana' }]);
    Receita.find.mockReturnValue({ sort });
    const res = criarRes();
    await listarReceitas({ query: {}, ownerId: 'o1' }, res);
    expect(Receita.find).toHaveBeenCalledWith({ ownerId: 'o1' });
    expect(sort).toHaveBeenCalledWith({ emitidaEm: -1 });
    expect(res.json).toHaveBeenCalledWith([{ pacienteNome: 'Ana' }]);
  });

  it('aplica filtros válidos e ignora os inválidos', async () => {
    const sort = jest.fn().mockResolvedValue([]);
    Receita.find.mockReturnValue({ sort });
    await listarReceitas(
      { query: { tipo: 'controle_especial', status: 'xyz', pacienteId: 'p1' }, ownerId: 'o1' },
      criarRes()
    );
    expect(Receita.find).toHaveBeenCalledWith({
      ownerId: 'o1',
      tipo: 'controle_especial',
      pacienteId: 'p1',
    });
  });

  it('responde 500 quando a consulta falha', async () => {
    Receita.find.mockImplementation(() => {
      throw new Error('falha');
    });
    const res = criarRes();
    await listarReceitas({ query: {}, ownerId: 'o1' }, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe('criarReceita com anotação', () => {
  it('liga a receita à anotação da consulta do mesmo paciente', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1', nome: 'Ana' });
    Anotacao.findOne.mockResolvedValue({ _id: 'a1' });
    Receita.create.mockImplementation(async (dados) => dados);
    await criarReceita({ body: corpoSimples({ anotacaoId: 'a1' }), ownerId: 'o1', usuarioId: 'u1' }, criarRes());
    expect(Anotacao.findOne).toHaveBeenCalledWith({ _id: 'a1', ownerId: 'o1', pacienteId: 'p1' });
    expect(Receita.create.mock.calls[0][0].anotacaoId).toBe('a1');
  });

  it('devolve 404 quando a anotação não é daquele paciente', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1', nome: 'Ana' });
    Anotacao.findOne.mockResolvedValue(null);
    const res = criarRes();
    await criarReceita({ body: corpoSimples({ anotacaoId: 'a9' }), ownerId: 'o1' }, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(Receita.create).not.toHaveBeenCalled();
  });

  it('sem anotação grava anotacaoId nulo', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1', nome: 'Ana' });
    Receita.create.mockImplementation(async (dados) => dados);
    await criarReceita({ body: corpoSimples(), ownerId: 'o1' }, criarRes());
    expect(Anotacao.findOne).not.toHaveBeenCalled();
    expect(Receita.create.mock.calls[0][0].anotacaoId).toBeNull();
  });
});

describe('criarReceita', () => {
  it('exige o paciente', async () => {
    const res = criarRes();
    await criarReceita({ body: corpoSimples({ pacienteId: '' }), ownerId: 'o1' }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(Receita.create).not.toHaveBeenCalled();
  });

  it('devolve 400 com a mensagem de validação', async () => {
    const res = criarRes();
    await criarReceita({ body: corpoControlado({ crm: '' }), ownerId: 'o1' }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0].erro).toMatch(/CRM/);
    expect(Paciente.findOne).not.toHaveBeenCalled();
  });

  it('devolve 404 quando o paciente não é da clínica', async () => {
    Paciente.findOne.mockResolvedValue(null);
    const res = criarRes();
    await criarReceita({ body: corpoSimples(), ownerId: 'o1' }, res);
    expect(Paciente.findOne).toHaveBeenCalledWith({ _id: 'p1', ownerId: 'o1' });
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('emite receita simples sem validade', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1', nome: 'Ana' });
    Receita.create.mockImplementation(async (dados) => dados);
    const res = criarRes();
    await criarReceita({ body: corpoSimples(), ownerId: 'o1', usuarioId: 'u1' }, res);
    const dados = Receita.create.mock.calls[0][0];
    expect(dados).toMatchObject({
      ownerId: 'o1',
      pacienteNome: 'Ana',
      tipo: 'simples',
      medico: 'Dr. Ricardo',
      emitidaPor: 'u1',
      validadeAte: null,
    });
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('emite controle especial com validade de 30 dias', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1', nome: 'Ana' });
    Receita.create.mockImplementation(async (dados) => dados);
    await criarReceita({ body: corpoControlado(), ownerId: 'o1', usuarioId: 'u1' }, criarRes());
    const dados = Receita.create.mock.calls[0][0];
    const dias = Math.round((dados.validadeAte - dados.emitidaEm) / (24 * 60 * 60 * 1000));
    expect(dias).toBe(30);
    expect(dados.crm).toBe('CRM/SC 12345');
    expect(dados.pacienteEndereco).toEqual(ENDERECO);
  });

  it('limita as observações a 500 caracteres', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1', nome: 'Ana' });
    Receita.create.mockImplementation(async (dados) => dados);
    await criarReceita(
      { body: corpoSimples({ observacoes: 'a'.repeat(800) }), ownerId: 'o1' },
      criarRes()
    );
    expect(Receita.create.mock.calls[0][0].observacoes).toHaveLength(500);
  });

  it('responde 400 quando o banco falha', async () => {
    Paciente.findOne.mockRejectedValue(new Error('id inválido'));
    const res = criarRes();
    await criarReceita({ body: corpoSimples(), ownerId: 'o1' }, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe('cancelarReceita', () => {
  it('exige o motivo', async () => {
    const res = criarRes();
    await cancelarReceita({ params: { id: 'r1' }, body: { motivo: ' ' }, ownerId: 'o1' }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(Receita.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('cancela só receita emitida do dono e registra quem e por quê', async () => {
    Receita.findOneAndUpdate.mockResolvedValue({ status: 'cancelada' });
    const res = criarRes();
    await cancelarReceita(
      { params: { id: 'r1' }, body: { motivo: 'Erro de dose' }, ownerId: 'o1', usuarioId: 'u1' },
      res
    );
    const [filtro, mudanca, opcoes] = Receita.findOneAndUpdate.mock.calls[0];
    expect(filtro).toEqual({ _id: 'r1', ownerId: 'o1', status: 'emitida' });
    expect(mudanca).toMatchObject({
      status: 'cancelada',
      canceladaPor: 'u1',
      motivoCancelamento: 'Erro de dose',
    });
    expect(opcoes).toEqual({ new: true });
    expect(res.json).toHaveBeenCalledWith({ status: 'cancelada' });
  });

  it('devolve 404 quando não existe ou já foi cancelada', async () => {
    Receita.findOneAndUpdate.mockResolvedValue(null);
    const res = criarRes();
    await cancelarReceita({ params: { id: 'r1' }, body: { motivo: 'x' }, ownerId: 'o1' }, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('responde 500 quando o banco falha', async () => {
    Receita.findOneAndUpdate.mockRejectedValue(new Error('falha'));
    const res = criarRes();
    await cancelarReceita({ params: { id: 'r1' }, body: { motivo: 'x' }, ownerId: 'o1' }, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});
