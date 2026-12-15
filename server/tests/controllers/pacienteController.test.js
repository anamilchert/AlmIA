jest.mock('../../src/models/Paciente', () => ({
  find: jest.fn(),
  findOne: jest.fn(),
  create: jest.fn(),
  insertMany: jest.fn(),
  findOneAndDelete: jest.fn(),
  findOneAndUpdate: jest.fn(),
}));
jest.mock('../../src/models/Conversa', () => ({ updateMany: jest.fn() }));
jest.mock('../../src/models/Anotacao', () => ({ find: jest.fn() }));
jest.mock('../../src/models/Receita', () => ({ find: jest.fn() }));
jest.mock('../../src/models/Atestado', () => ({ find: jest.fn() }));
jest.mock('../../src/models/Agendamento', () => ({ findOne: jest.fn() }));
jest.mock('../../src/utils/buildTimelinePaciente', () => jest.fn());
jest.mock('xlsx', () => ({
  read: jest.fn(),
  utils: { sheet_to_json: jest.fn() },
}));

const XLSX = require('xlsx');
const Paciente = require('../../src/models/Paciente');
const Conversa = require('../../src/models/Conversa');
const Anotacao = require('../../src/models/Anotacao');
const Receita = require('../../src/models/Receita');
const Atestado = require('../../src/models/Atestado');
const Agendamento = require('../../src/models/Agendamento');
const buildTimelinePaciente = require('../../src/utils/buildTimelinePaciente');
const {
  listarPacientes,
  obterPaciente,
  criarPaciente,
  atualizarPaciente,
  buscarPacientePorTelefone,
  buscarPacientePorNome,
  importarPacientes,
  removerPaciente,
} = require('../../src/controllers/pacienteController');

function criarRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

function mockPlanilha(linhas) {
  XLSX.read.mockReturnValue({ SheetNames: ['Aba1'], Sheets: { Aba1: {} } });
  XLSX.utils.sheet_to_json.mockReturnValue(linhas);
}

beforeEach(() => jest.resetAllMocks());

describe('listarPacientes', () => {
  it('devolve a lista de pacientes', async () => {
    const lista = [{ nome: 'Maria' }];
    Paciente.find.mockReturnValue({ select: jest.fn().mockResolvedValue(lista) });
    const res = criarRes();
    await listarPacientes({}, res);
    expect(res.json).toHaveBeenCalledWith(lista);
  });

  it('responde 500 se o banco falhar', async () => {
    Paciente.find.mockImplementation(() => { throw new Error('banco'); });
    const res = criarRes();
    await listarPacientes({}, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe('obterPaciente', () => {
  it('devolve paciente, timeline e estatísticas', async () => {
    const paciente = {
      consultas: [
        { especialidade: 'Ortopedia' },
        { especialidade: 'Ortopedia' },
        { especialidade: 'Cardiologia' },
      ],
      conversasResumo: [{ duracaoMinutos: 5 }, { duracaoMinutos: null }],
    };
    Paciente.findOne.mockResolvedValue(paciente);
    Receita.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([]) });
    Atestado.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([]) });
    buildTimelinePaciente.mockReturnValue(['evento']);
    const res = criarRes();

    await obterPaciente({ params: { id: '1' } }, res);

    expect(res.json).toHaveBeenCalledWith({
      paciente,
      timeline: ['evento'],
      stats: { consultas: 3, conversas: 2, especialidades: 2, emAberto: 1 },
    });
  });

  it('inclui anotações e receitas na linha do tempo do gestor', async () => {
    const paciente = { _id: 'p1', consultas: [], conversasResumo: [] };
    const anotacoes = [{ _id: 'a1', texto: 'Dor no joelho' }];
    const receitas = [{ _id: 'r1', anotacaoId: 'a1' }];
    Paciente.findOne.mockResolvedValue(paciente);
    Anotacao.find.mockReturnValue({ lean: jest.fn().mockResolvedValue(anotacoes) });
    Receita.find.mockReturnValue({ lean: jest.fn().mockResolvedValue(receitas) });
    const atestados = [{ _id: 't1', anotacaoId: 'a1' }];
    Atestado.find.mockReturnValue({ lean: jest.fn().mockResolvedValue(atestados) });
    buildTimelinePaciente.mockReturnValue([]);

    await obterPaciente({ params: { id: 'p1' }, ownerId: 'o1', papel: 'gestor' }, criarRes());

    expect(Anotacao.find).toHaveBeenCalledWith({ ownerId: 'o1', pacienteId: 'p1' });
    expect(Receita.find).toHaveBeenCalledWith({ ownerId: 'o1', pacienteId: 'p1' });
    expect(Atestado.find).toHaveBeenCalledWith({ ownerId: 'o1', pacienteId: 'p1' });
    expect(buildTimelinePaciente).toHaveBeenCalledWith(paciente, { anotacoes, receitas, atestados });
  });

  it('não entrega as anotações clínicas para a recepção', async () => {
    const paciente = { _id: 'p1', consultas: [], conversasResumo: [] };
    Paciente.findOne.mockResolvedValue(paciente);
    Receita.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([]) });
    Atestado.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([]) });
    buildTimelinePaciente.mockReturnValue([]);

    await obterPaciente({ params: { id: 'p1' }, ownerId: 'o1', papel: 'recepcao' }, criarRes());

    expect(Anotacao.find).not.toHaveBeenCalled();
    expect(buildTimelinePaciente).toHaveBeenCalledWith(paciente, { anotacoes: [], receitas: [], atestados: [] });
  });

  describe('com ?agendamento', () => {
    const paciente = { _id: 'p1', consultas: [], conversasResumo: [] };

    function prepararListas() {
      Anotacao.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([]) });
      Receita.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([]) });
      Atestado.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([]) });
      buildTimelinePaciente.mockReturnValue([]);
      Paciente.findOne.mockResolvedValue(paciente);
    }

    function leanDe(valor) {
      return { lean: jest.fn().mockReturnValue({ catch: jest.fn().mockResolvedValue(valor) }) };
    }

    it('devolve o médico e a especialidade da consulta do próprio paciente', async () => {
      prepararListas();
      Agendamento.findOne.mockReturnValue(
        leanDe({ _id: 'ag1', pacienteId: 'p1', medico: 'Dr. Ricardo', especialidade: 'Ortopedia', data: 'D' })
      );
      const res = criarRes();

      await obterPaciente({ params: { id: 'p1' }, query: { agendamento: 'ag1' }, ownerId: 'o1', papel: 'gestor' }, res);

      expect(Agendamento.findOne).toHaveBeenCalledWith({ _id: 'ag1', ownerId: 'o1' });
      expect(res.json.mock.calls[0][0].agendamento).toEqual({
        _id: 'ag1', medico: 'Dr. Ricardo', especialidade: 'Ortopedia', data: 'D',
      });
    });

    it('ignora a consulta de outro paciente', async () => {
      prepararListas();
      Agendamento.findOne.mockReturnValue(leanDe({ _id: 'ag1', pacienteId: 'p9', medico: 'Dr. X' }));
      const res = criarRes();

      await obterPaciente({ params: { id: 'p1' }, query: { agendamento: 'ag1' }, ownerId: 'o1', papel: 'gestor' }, res);

      expect(res.json.mock.calls[0][0].agendamento).toBeNull();
    });

    it('devolve null quando a consulta não existe ou o id é inválido', async () => {
      prepararListas();
      Agendamento.findOne.mockReturnValue(leanDe(null));
      const res = criarRes();

      await obterPaciente({ params: { id: 'p1' }, query: { agendamento: 'lixo' }, ownerId: 'o1', papel: 'gestor' }, res);

      expect(res.json.mock.calls[0][0].agendamento).toBeNull();
    });

    it('sem o parâmetro não consulta nem devolve agendamento', async () => {
      prepararListas();
      const res = criarRes();

      await obterPaciente({ params: { id: 'p1' }, query: {}, ownerId: 'o1', papel: 'gestor' }, res);

      expect(Agendamento.findOne).not.toHaveBeenCalled();
      expect(res.json.mock.calls[0][0]).not.toHaveProperty('agendamento');
    });
  });

  it('retorna 404 quando não encontra', async () => {
    Paciente.findOne.mockResolvedValue(null);
    const res = criarRes();
    await obterPaciente({ params: { id: '1' } }, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('responde 500 se o banco falhar', async () => {
    Paciente.findOne.mockRejectedValue(new Error('banco'));
    const res = criarRes();
    await obterPaciente({ params: { id: '1' } }, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe('criarPaciente', () => {
  it('cria o paciente com o ownerId e responde 201', async () => {
    Paciente.create.mockResolvedValue({ _id: 'p1' });
    const res = criarRes();
    await criarPaciente({ body: { nome: 'Maria', telefone: '5511987654321' }, ownerId: 'owner-teste-001' }, res);
    expect(Paciente.create).toHaveBeenCalledWith(
      expect.objectContaining({ nome: 'Maria', ownerId: 'owner-teste-001' })
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('normaliza o endereço e preenche a cidade do paciente', async () => {
    Paciente.create.mockResolvedValue({ _id: 'p1' });
    await criarPaciente(
      { body: { nome: 'Maria', endereco: { cep: '89201100', rua: 'Rua A', cidade: 'Joinville', estado: 'sc' } }, ownerId: 'o' },
      criarRes()
    );
    const dados = Paciente.create.mock.calls[0][0];
    expect(dados.endereco).toEqual(expect.objectContaining({ cep: '89201-100', estado: 'SC', cidade: 'Joinville' }));
    expect(dados.cidade).toBe('Joinville');
  });

  it('responde 400 com detalhes se a criação falhar', async () => {
    Paciente.create.mockRejectedValue(new Error('inválido'));
    const res = criarRes();
    await criarPaciente({ body: {} }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ detalhes: 'inválido' }));
  });
});

describe('atualizarPaciente', () => {
  it('atualiza o endereço do paciente do dono', async () => {
    const enderecoSalvo = {
      cep: '89201-100', rua: 'Rua A', numero: '10', complemento: '', bairro: 'Centro', cidade: 'Joinville', estado: 'SC',
    };
    Paciente.findOneAndUpdate.mockResolvedValue({ _id: 'p1', endereco: enderecoSalvo });
    const res = criarRes();
    await atualizarPaciente(
      {
        params: { id: 'p1' },
        body: { endereco: { cep: '89201100', rua: '  Rua A ', numero: '10', bairro: 'Centro', cidade: 'Joinville', estado: 'sc' } },
        ownerId: 'owner-teste-001',
      },
      res
    );
    expect(Paciente.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: 'p1', ownerId: 'owner-teste-001' },
      { $set: { endereco: enderecoSalvo, cidade: 'Joinville' } },
      { new: true }
    );
    expect(res.json).toHaveBeenCalledWith({ _id: 'p1', endereco: enderecoSalvo });
  });

  it('ignora campos que não são editáveis', async () => {
    Paciente.findOneAndUpdate.mockResolvedValue({ _id: 'p1' });
    const res = criarRes();
    await atualizarPaciente(
      { params: { id: 'p1' }, body: { endereco: { rua: 'Rua A' }, ownerId: 'outro', consultas: [] }, ownerId: 'owner-teste-001' },
      res
    );
    expect(Object.keys(Paciente.findOneAndUpdate.mock.calls[0][1].$set).sort()).toEqual(['cidade', 'endereco']);
  });

  it('atualiza os dados pessoais, o plano e as observações', async () => {
    Paciente.findOneAndUpdate.mockResolvedValue({ _id: 'p1' });
    const res = criarRes();
    await atualizarPaciente(
      {
        params: { id: 'p1' },
        ownerId: 'o',
        body: {
          nome: '  Maria Souza ',
          dataNascimento: '2004-01-11',
          telefone: ' 47999999999 ',
          email: 'maria@x.com',
          cpf: '123.456.789-00',
          observacoesInternas: 'Prefere manhã',
          planoSaude: { operadora: 'Amil', carteirinha: '123', validade: '12/2027' },
        },
      },
      res
    );
    const set = Paciente.findOneAndUpdate.mock.calls[0][1].$set;
    expect(set).toEqual({
      nome: 'Maria Souza',
      dataNascimento: new Date('2004-01-11T12:00:00.000Z'),
      telefone: '47999999999',
      email: 'maria@x.com',
      cpf: '123.456.789-00',
      observacoesInternas: 'Prefere manhã',
      planoSaude: { operadora: 'Amil', carteirinha: '123', validade: '12/2027' },
    });
    expect(res.json).toHaveBeenCalledWith({ _id: 'p1' });
  });

  it('limpa a data de nascimento quando vem vazia', async () => {
    Paciente.findOneAndUpdate.mockResolvedValue({ _id: 'p1' });
    await atualizarPaciente({ params: { id: 'p1' }, ownerId: 'o', body: { dataNascimento: '' } }, criarRes());
    expect(Paciente.findOneAndUpdate.mock.calls[0][1].$set).toEqual({ dataNascimento: null });
  });

  it('responde 400 para nome vazio ou data inválida', async () => {
    const res1 = criarRes();
    await atualizarPaciente({ params: { id: 'p1' }, ownerId: 'o', body: { nome: '  ' } }, res1);
    expect(res1.status).toHaveBeenCalledWith(400);
    const res2 = criarRes();
    await atualizarPaciente({ params: { id: 'p1' }, ownerId: 'o', body: { dataNascimento: 'abc' } }, res2);
    expect(res2.status).toHaveBeenCalledWith(400);
    expect(Paciente.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('responde 400 quando não há campo válido', async () => {
    const res = criarRes();
    await atualizarPaciente({ params: { id: 'p1' }, body: { consultas: [] }, ownerId: 'o' }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(Paciente.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('responde 404 quando o paciente não existe', async () => {
    Paciente.findOneAndUpdate.mockResolvedValue(null);
    const res = criarRes();
    await atualizarPaciente({ params: { id: 'x' }, body: { endereco: { rua: 'Rua A' } }, ownerId: 'o' }, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('responde 500 se o banco falhar', async () => {
    Paciente.findOneAndUpdate.mockRejectedValue(new Error('banco'));
    const res = criarRes();
    await atualizarPaciente({ params: { id: 'x' }, body: { endereco: { rua: 'Rua A' } }, ownerId: 'o' }, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe('buscarPacientePorTelefone', () => {
  it('devolve null sem consultar o banco quando o número é vazio ou curto', async () => {
    await expect(buscarPacientePorTelefone('')).resolves.toBeNull();
    await expect(buscarPacientePorTelefone('123')).resolves.toBeNull();
    expect(Paciente.find).not.toHaveBeenCalled();
  });

  it('encontra o paciente pelos últimos 8 dígitos, ignorando a formatação', async () => {
    const maria = { nome: 'Maria', telefone: '(47) 99123-4567' };
    Paciente.find.mockResolvedValue([{ nome: 'João', telefone: '11 98888-7777' }, maria]);

    await expect(buscarPacientePorTelefone('5547991234567', 'owner-teste-001')).resolves.toBe(maria);
    expect(Paciente.find).toHaveBeenCalledWith({
      ownerId: 'owner-teste-001',
      telefone: { $ne: '' },
    });
  });

  it('devolve null quando nenhum cadastro combina', async () => {
    Paciente.find.mockResolvedValue([{ nome: 'João', telefone: '11 98888-7777' }]);
    await expect(buscarPacientePorTelefone('5547991234567', 'owner-teste-001')).resolves.toBeNull();
  });
});

describe('buscarPacientePorNome', () => {
  it('busca sem diferenciar maiúsculas e ignorando espaços nas pontas', async () => {
    Paciente.findOne.mockResolvedValue(null);
    await buscarPacientePorNome('  Maria Silva ', 'owner-teste-001');
    expect(Paciente.findOne).toHaveBeenCalledWith({
      ownerId: 'owner-teste-001',
      nome: { $regex: '^Maria Silva$', $options: 'i' },
    });
  });

  it('escapa caracteres especiais de regex', async () => {
    Paciente.findOne.mockResolvedValue(null);
    await buscarPacientePorNome('Maria (Silva)', 'owner-teste-001');
    expect(Paciente.findOne).toHaveBeenCalledWith({
      ownerId: 'owner-teste-001',
      nome: { $regex: '^Maria \\(Silva\\)$', $options: 'i' },
    });
  });
});

describe('importarPacientes', () => {
  it('retorna 400 quando não há arquivo', async () => {
    const res = criarRes();
    await importarPacientes({}, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(XLSX.read).not.toHaveBeenCalled();
  });

  it('retorna 400 quando nenhuma linha tem nome', async () => {
    mockPlanilha([{ telefone: '1' }, { nome: '   ' }]);
    const res = criarRes();
    await importarPacientes({ file: { buffer: Buffer.from('x') } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(Paciente.insertMany).not.toHaveBeenCalled();
  });

  it('importa só as linhas válidas e monta os campos', async () => {
    mockPlanilha([
      {
        nome: '  Maria Silva ', telefone: 5511987654321, dataNascimento: '1985-03-15',
        cidade: 'Joinville', email: 'm@x.com', operadora: 'Amil',
      },
      { nome: 'João' },
      { telefone: '999' },
    ]);
    Paciente.insertMany.mockImplementation(async (docs) => docs);
    const res = criarRes();

    await importarPacientes({ file: { buffer: Buffer.from('x') } }, res);

    const docs = Paciente.insertMany.mock.calls[0][0];
    expect(docs).toHaveLength(2);
    expect(docs[0]).toMatchObject({
      nome: 'Maria Silva',
      telefone: '5511987654321',
      cidade: 'Joinville',
      email: 'm@x.com',
      planoSaude: { operadora: 'Amil' },
    });
    expect(docs[0].dataNascimento).toBeInstanceOf(Date);
    expect(docs[1]).toMatchObject({ nome: 'João', telefone: '', cidade: '', email: '' });
    expect(docs[1].dataNascimento).toBeUndefined();
    expect(docs[1].planoSaude).toBeUndefined();
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ total: 2 }));
  });

  it('responde 400 se a leitura ou a inserção falhar', async () => {
    XLSX.read.mockImplementation(() => { throw new Error('arquivo corrompido'); });
    const res = criarRes();
    await importarPacientes({ file: { buffer: Buffer.from('x') } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ detalhes: 'arquivo corrompido' })
    );
  });
});

describe('removerPaciente', () => {
  it('retorna 404 quando o paciente não existe', async () => {
    Paciente.findOneAndDelete.mockResolvedValue(null);
    const res = criarRes();
    await removerPaciente({ params: { id: '1' } }, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(Conversa.updateMany).not.toHaveBeenCalled();
  });

  it('remove o paciente e desvincula as conversas dele', async () => {
    Paciente.findOneAndDelete.mockResolvedValue({ _id: 'p1' });
    const res = criarRes();
    await removerPaciente({ params: { id: 'p1' }, ownerId: 'owner-teste-001' }, res);
    expect(Conversa.updateMany).toHaveBeenCalledWith(
      { ownerId: 'owner-teste-001', pacienteId: 'p1' },
      { $set: { pacienteId: null } }
    );
    expect(res.json).toHaveBeenCalledWith({ ok: true });
  });

  it('responde 500 se o banco falhar', async () => {
    Paciente.findOneAndDelete.mockRejectedValue(new Error('banco'));
    const res = criarRes();
    await removerPaciente({ params: { id: '1' } }, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});