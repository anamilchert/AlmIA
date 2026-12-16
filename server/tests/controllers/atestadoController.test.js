jest.mock('../../src/models/Atestado', () => ({
  find: jest.fn(),
  create: jest.fn(),
  findOneAndUpdate: jest.fn(),
}));
jest.mock('../../src/models/Paciente', () => ({ findOne: jest.fn() }));
jest.mock('../../src/models/Anotacao', () => ({ findOne: jest.fn() }));
jest.mock('../../src/controllers/cidController', () => ({ registrarUsoCid: jest.fn() }));

const Atestado = require('../../src/models/Atestado');
const Paciente = require('../../src/models/Paciente');
const Anotacao = require('../../src/models/Anotacao');
const { registrarUsoCid } = require('../../src/controllers/cidController');
const {
  listarAtestados, criarAtestado, cancelarAtestado, validarAtestado,
} = require('../../src/controllers/atestadoController');

function criarRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

const TEXTO = 'Atesto que o paciente necessita de 3 dias de afastamento.';

function afastamento(extra = {}) {
  return {
    pacienteId: 'p1', tipo: 'afastamento', medico: 'Dr. Ricardo', crm: 'CRM/SC 111',
    data: '2026-12-15', diasAfastamento: 3, texto: TEXTO, ...extra,
  };
}

function comparecimento(extra = {}) {
  return {
    pacienteId: 'p1', tipo: 'comparecimento', medico: 'Dr. Ricardo', data: '2026-12-15',
    horaInicio: '08:00', horaFim: '09:00', texto: 'Atesto que o paciente compareceu.', ...extra,
  };
}

function acompanhante(extra = {}) {
  return comparecimento({ tipo: 'acompanhante', acompanhanteNome: 'José Silva', ...extra });
}

beforeEach(() => jest.resetAllMocks());

describe('validarAtestado', () => {
  it('aceita os três tipos completos', () => {
    expect(validarAtestado(afastamento())).toBe('');
    expect(validarAtestado(comparecimento())).toBe('');
    expect(validarAtestado(acompanhante())).toBe('');
  });

  it('recusa tipo inválido', () => {
    expect(validarAtestado(afastamento({ tipo: 'x' }))).toBe('Tipo de atestado inválido.');
  });

  it('exige médico, data e texto', () => {
    expect(validarAtestado(afastamento({ medico: ' ' }))).toBe('Informe o médico.');
    expect(validarAtestado(afastamento({ data: '' }))).toBe('Informe a data.');
    expect(validarAtestado(afastamento({ data: 'lixo' }))).toBe('Informe a data.');
    expect(validarAtestado(afastamento({ texto: '  ' }))).toBe('O texto do atestado não pode ficar vazio.');
  });

  it('afastamento exige dias inteiros de 1 a 365', () => {
    expect(validarAtestado(afastamento({ diasAfastamento: 0 }))).toMatch(/dias de afastamento/);
    expect(validarAtestado(afastamento({ diasAfastamento: 1.5 }))).toMatch(/dias de afastamento/);
    expect(validarAtestado(afastamento({ diasAfastamento: 366 }))).toMatch(/dias de afastamento/);
    expect(validarAtestado(afastamento({ diasAfastamento: '' }))).toMatch(/dias de afastamento/);
    expect(validarAtestado(afastamento({ diasAfastamento: '5' }))).toBe('');
  });

  it('acompanhante exige o nome do acompanhante', () => {
    expect(validarAtestado(acompanhante({ acompanhanteNome: ' ' }))).toBe('Informe o nome do acompanhante.');
  });

  it('valida os horários de comparecimento e acompanhante', () => {
    expect(validarAtestado(comparecimento({ horaInicio: '25:00' }))).toBe('Horário inválido.');
    expect(validarAtestado(comparecimento({ horaFim: '8h' }))).toBe('Horário inválido.');
    expect(validarAtestado(comparecimento({ horaInicio: '10:00', horaFim: '09:00' }))).toBe(
      'O horário de saída deve ser depois da entrada.'
    );
    expect(validarAtestado(comparecimento({ horaInicio: '', horaFim: '' }))).toBe('');
  });

  it('só aceita CID com a autorização do paciente', () => {
    expect(validarAtestado(afastamento({ cid: 'M54.5' }))).toBe(
      'Marque a autorização do paciente para informar o CID.'
    );
    expect(validarAtestado(afastamento({ cid: 'M54.5', cidAutorizado: true }))).toBe('');
  });
});

describe('listarAtestados', () => {
  it('lista do mais recente para o mais antigo, só do dono', async () => {
    const sort = jest.fn().mockResolvedValue([{ pacienteNome: 'Ana' }]);
    Atestado.find.mockReturnValue({ sort });
    const res = criarRes();
    await listarAtestados({ query: {}, ownerId: 'o1' }, res);
    expect(Atestado.find).toHaveBeenCalledWith({ ownerId: 'o1' });
    expect(sort).toHaveBeenCalledWith({ emitidoEm: -1 });
    expect(res.json).toHaveBeenCalledWith([{ pacienteNome: 'Ana' }]);
  });

  it('aplica filtros válidos e ignora os inválidos', async () => {
    const sort = jest.fn().mockResolvedValue([]);
    Atestado.find.mockReturnValue({ sort });
    await listarAtestados({ query: { tipo: 'acompanhante', status: 'xyz', pacienteId: 'p1' }, ownerId: 'o1' }, criarRes());
    expect(Atestado.find).toHaveBeenCalledWith({ ownerId: 'o1', tipo: 'acompanhante', pacienteId: 'p1' });
  });

  it('responde 500 quando a consulta falha', async () => {
    Atestado.find.mockImplementation(() => { throw new Error('banco'); });
    const res = criarRes();
    await listarAtestados({ query: {}, ownerId: 'o1' }, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe('criarAtestado', () => {
  it('emite atestado de afastamento com o nome do paciente do cadastro', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1', nome: 'Maria Silva' });
    Atestado.create.mockImplementation(async (d) => d);
    const res = criarRes();

    await criarAtestado({ body: afastamento(), ownerId: 'o1', usuarioId: 'u1' }, res);

    expect(Paciente.findOne).toHaveBeenCalledWith({ _id: 'p1', ownerId: 'o1' });
    expect(Atestado.create).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerId: 'o1', pacienteId: 'p1', pacienteNome: 'Maria Silva', anotacaoId: null,
        tipo: 'afastamento', diasAfastamento: 3, horaInicio: '', horaFim: '',
        acompanhanteNome: '', cid: '', cidAutorizado: false, texto: TEXTO, emitidoPor: 'u1',
      })
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('guarda o CID autorizado só no afastamento', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1', nome: 'Maria' });
    Atestado.create.mockImplementation(async (d) => d);
    await criarAtestado({ body: afastamento({ cid: ' M54.5 ', cidAutorizado: true }), ownerId: 'o1' }, criarRes());
    expect(Atestado.create).toHaveBeenCalledWith(expect.objectContaining({ cid: 'M54.5', cidAutorizado: true }));

    Atestado.create.mockClear();
    await criarAtestado({ body: comparecimento({ cid: 'M54.5', cidAutorizado: true }), ownerId: 'o1' }, criarRes());
    expect(Atestado.create).toHaveBeenCalledWith(
      expect.objectContaining({ cid: '', cidAutorizado: false, diasAfastamento: null })
    );
  });

  it('registra o uso do CID para a recomendação da clínica', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1', nome: 'Maria' });
    Atestado.create.mockImplementation(async (d) => d);
    registrarUsoCid.mockResolvedValue(true);
    await criarAtestado({ body: afastamento({ cid: 'M54.5', cidAutorizado: true }), ownerId: 'o1' }, criarRes());
    expect(registrarUsoCid).toHaveBeenCalledWith('o1', 'M54.5');
  });

  it('não registra uso quando não há CID', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1', nome: 'Maria' });
    Atestado.create.mockImplementation(async (d) => d);
    await criarAtestado({ body: afastamento(), ownerId: 'o1' }, criarRes());
    expect(registrarUsoCid).not.toHaveBeenCalled();
  });

  it('emite o atestado mesmo se registrar o uso do CID falhar', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1', nome: 'Maria' });
    Atestado.create.mockImplementation(async (d) => d);
    registrarUsoCid.mockRejectedValue(new Error('banco'));
    const res = criarRes();
    await criarAtestado({ body: afastamento({ cid: 'M54.5', cidAutorizado: true }), ownerId: 'o1' }, res);
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('emite declaração de comparecimento e atestado de acompanhante', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1', nome: 'Maria' });
    Atestado.create.mockImplementation(async (d) => d);

    await criarAtestado({ body: acompanhante(), ownerId: 'o1' }, criarRes());
    expect(Atestado.create).toHaveBeenCalledWith(
      expect.objectContaining({ tipo: 'acompanhante', acompanhanteNome: 'José Silva', horaInicio: '08:00', horaFim: '09:00' })
    );

    Atestado.create.mockClear();
    await criarAtestado({ body: comparecimento({ acompanhanteNome: 'Fulano' }), ownerId: 'o1' }, criarRes());
    expect(Atestado.create).toHaveBeenCalledWith(expect.objectContaining({ acompanhanteNome: '' }));
  });

  it('liga o atestado à anotação do mesmo paciente', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1', nome: 'Maria' });
    Anotacao.findOne.mockResolvedValue({ _id: 'a1' });
    Atestado.create.mockImplementation(async (d) => d);

    await criarAtestado({ body: afastamento({ anotacaoId: 'a1' }), ownerId: 'o1' }, criarRes());

    expect(Anotacao.findOne).toHaveBeenCalledWith({ _id: 'a1', ownerId: 'o1', pacienteId: 'p1' });
    expect(Atestado.create).toHaveBeenCalledWith(expect.objectContaining({ anotacaoId: 'a1' }));
  });

  it('404 quando a anotação não é do paciente', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1', nome: 'Maria' });
    Anotacao.findOne.mockResolvedValue(null);
    const res = criarRes();
    await criarAtestado({ body: afastamento({ anotacaoId: 'a9' }), ownerId: 'o1' }, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ erro: 'Anotação não encontrada.' });
    expect(Atestado.create).not.toHaveBeenCalled();
  });

  it('400 sem paciente e 400 com dados inválidos', async () => {
    const res = criarRes();
    await criarAtestado({ body: afastamento({ pacienteId: '' }), ownerId: 'o1' }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ erro: 'Escolha o paciente.' });

    const res2 = criarRes();
    await criarAtestado({ body: afastamento({ diasAfastamento: 0 }), ownerId: 'o1' }, res2);
    expect(res2.status).toHaveBeenCalledWith(400);
    expect(Paciente.findOne).not.toHaveBeenCalled();
  });

  it('404 quando o paciente não existe', async () => {
    Paciente.findOne.mockResolvedValue(null);
    const res = criarRes();
    await criarAtestado({ body: afastamento(), ownerId: 'o1' }, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('corta o texto no limite', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1', nome: 'Maria' });
    Atestado.create.mockImplementation(async (d) => d);
    await criarAtestado({ body: afastamento({ texto: 'a'.repeat(2500) }), ownerId: 'o1' }, criarRes());
    expect(Atestado.create.mock.calls[0][0].texto).toHaveLength(2000);
  });

  it('400 quando o banco recusa', async () => {
    Paciente.findOne.mockResolvedValue({ _id: 'p1', nome: 'Maria' });
    Atestado.create.mockRejectedValue(new Error('banco'));
    const res = criarRes();
    await criarAtestado({ body: afastamento(), ownerId: 'o1' }, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe('cancelarAtestado', () => {
  it('cancela com motivo e guarda quem cancelou', async () => {
    Atestado.findOneAndUpdate.mockResolvedValue({ status: 'cancelado' });
    const res = criarRes();
    await cancelarAtestado({ params: { id: 't1' }, body: { motivo: ' Erro de digitação ' }, ownerId: 'o1', usuarioId: 'u1' }, res);

    expect(Atestado.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: 't1', ownerId: 'o1', status: 'emitido' },
      expect.objectContaining({ status: 'cancelado', canceladoPor: 'u1', motivoCancelamento: 'Erro de digitação' }),
      { new: true }
    );
    expect(res.json).toHaveBeenCalledWith({ status: 'cancelado' });
  });

  it('exige o motivo', async () => {
    const res = criarRes();
    await cancelarAtestado({ params: { id: 't1' }, body: { motivo: ' ' }, ownerId: 'o1' }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(Atestado.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('404 quando não existe ou já foi cancelado', async () => {
    Atestado.findOneAndUpdate.mockResolvedValue(null);
    const res = criarRes();
    await cancelarAtestado({ params: { id: 't1' }, body: { motivo: 'x' }, ownerId: 'o1' }, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('500 quando o banco falha', async () => {
    Atestado.findOneAndUpdate.mockRejectedValue(new Error('banco'));
    const res = criarRes();
    await cancelarAtestado({ params: { id: 't1' }, body: { motivo: 'x' }, ownerId: 'o1' }, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});
