const Paciente = require('../models/Paciente');
const buildTimelinePaciente = require('../utils/buildTimelinePaciente');
const XLSX = require('xlsx');
const Conversa = require('../models/Conversa');
const Anotacao = require('../models/Anotacao');
const Receita = require('../models/Receita');
const Atestado = require('../models/Atestado');
const Agendamento = require('../models/Agendamento');
const { normalizarEndereco } = require('../utils/endereco');

async function listarPacientes(req, res) {
  try {
    const pacientes = await Paciente.find({ ownerId: req.ownerId })
      .select('nome telefone endereco planoSaude.operadora dataCadastro');
    res.json(pacientes);
  } catch (err) {
    res.status(500).json({ erro: 'Erro ao listar pacientes.' });
  }
}

async function obterPaciente(req, res) {
  try {
    const paciente = await Paciente.findOne({
      _id: req.params.id,
      ownerId: req.ownerId
    });

    if (!paciente) {
      return res.status(404).json({ erro: 'Paciente não encontrado.' });
    }

    const filtro = { ownerId: req.ownerId, pacienteId: paciente._id };
    const [anotacoes, receitas, atestados] = await Promise.all([
      req.papel === 'gestor' ? Anotacao.find(filtro).lean() : [],
      Receita.find(filtro).lean(),
      Atestado.find(filtro).lean()
    ]);

    const agendamentoId = req.query && req.query.agendamento;
    let agendamento = null;
    if (agendamentoId) {
      const encontrado = await Agendamento.findOne({
        _id: agendamentoId,
        ownerId: req.ownerId
      }).lean().catch(() => null);
      if (encontrado && String(encontrado.pacienteId) === String(paciente._id)) {
        agendamento = {
          _id: encontrado._id,
          medico: encontrado.medico || '',
          especialidade: encontrado.especialidade || '',
          data: encontrado.data
        };
      }
    }

    res.json({
      paciente,
      ...(agendamentoId ? { agendamento } : {}),
      timeline: buildTimelinePaciente(paciente, { anotacoes, receitas, atestados }),
      stats: {
        consultas: paciente.consultas.length,
        conversas: paciente.conversasResumo.length,
        especialidades: [...new Set(paciente.consultas.map(c => c.especialidade))].length,
        emAberto: paciente.conversasResumo.filter(c => c.duracaoMinutos === null).length
      }
    });
  } catch (err) {
    res.status(500).json({ erro: 'Erro ao buscar paciente.' });
  }
}

async function criarPaciente(req, res) {
  try {
    const dados = { ...req.body, ownerId: req.ownerId };
    if (req.body && req.body.endereco !== undefined) {
      dados.endereco = normalizarEndereco(req.body.endereco);
      if (dados.endereco.cidade && !dados.cidade) dados.cidade = dados.endereco.cidade;
    }
    const novoPaciente = await Paciente.create(dados);
    res.status(201).json(novoPaciente);
  } catch (err) {
    res.status(400).json({ erro: 'Erro ao criar paciente.', detalhes: err.message });
  }
}

function texto(valor, limite) {
  return String(valor == null ? '' : valor).trim().slice(0, limite);
}

function lerDataNascimento(valor) {
  if (valor === '' || valor === null) return { data: null };
  const bruto = String(valor).trim();
  const iso = /^\d{4}-\d{2}-\d{2}/.test(bruto) ? `${bruto.slice(0, 10)}T12:00:00.000Z` : bruto;
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return { erro: 'Data de nascimento inválida.' };
  return { data };
}

async function atualizarPaciente(req, res) {
  try {
    const corpo = req.body || {};
    const mudancas = {};

    if (corpo.nome !== undefined) {
      const nome = texto(corpo.nome, 120);
      if (!nome) return res.status(400).json({ erro: 'Informe o nome do paciente.' });
      mudancas.nome = nome;
    }
    if (corpo.dataNascimento !== undefined) {
      const lida = lerDataNascimento(corpo.dataNascimento);
      if (lida.erro) return res.status(400).json({ erro: lida.erro });
      mudancas.dataNascimento = lida.data;
    }
    if (corpo.telefone !== undefined) mudancas.telefone = texto(corpo.telefone, 30);
    if (corpo.email !== undefined) mudancas.email = texto(corpo.email, 120);
    if (corpo.cpf !== undefined) mudancas.cpf = texto(corpo.cpf, 20);
    if (corpo.observacoesInternas !== undefined) {
      mudancas.observacoesInternas = texto(corpo.observacoesInternas, 2000);
    }
    if (corpo.planoSaude && typeof corpo.planoSaude === 'object') {
      mudancas.planoSaude = {
        operadora: texto(corpo.planoSaude.operadora, 80),
        carteirinha: texto(corpo.planoSaude.carteirinha, 80),
        validade: texto(corpo.planoSaude.validade, 20)
      };
    }
    if (corpo.endereco && typeof corpo.endereco === 'object') {
      mudancas.endereco = normalizarEndereco(corpo.endereco);
      mudancas.cidade = mudancas.endereco.cidade;
    }

    if (!Object.keys(mudancas).length) {
      return res.status(400).json({ erro: 'Nenhum campo válido para atualizar.' });
    }
    const atualizado = await Paciente.findOneAndUpdate(
      { _id: req.params.id, ownerId: req.ownerId },
      { $set: mudancas },
      { new: true }
    );
    if (!atualizado) {
      return res.status(404).json({ erro: 'Paciente não encontrado.' });
    }
    res.json(atualizado);
  } catch (err) {
    res.status(500).json({ erro: 'Erro ao atualizar paciente.' });
  }
}

function chaveTelefone(telefone) {
  return String(telefone || '').replace(/\D/g, '').slice(-8);
}

async function buscarPacientePorTelefone(telefone, ownerId) {
  const chave = chaveTelefone(telefone);
  if (chave.length < 8) return null;

  const candidatos = await Paciente.find({ ownerId, telefone: { $ne: '' } });
  return candidatos.find((p) => chaveTelefone(p.telefone) === chave) || null;
}

async function buscarPacientePorNome(nome, ownerId) {
  const nomeSeguro = nome.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return Paciente.findOne({
    ownerId,
    nome: { $regex: `^${nomeSeguro}$`, $options: 'i' }
  });
}

async function importarPacientes(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ erro: 'Nenhum arquivo enviado.' });
    }

    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const primeiraAba = workbook.SheetNames[0];
    const linhas = XLSX.utils.sheet_to_json(workbook.Sheets[primeiraAba]);

    const pacientesParaCriar = linhas
      .filter((l) => l.nome && l.nome.trim())
      .map((l) => ({
        ownerId: req.ownerId,
        nome: String(l.nome).trim(),
        telefone: l.telefone ? String(l.telefone).trim() : '',
        dataNascimento: l.dataNascimento ? new Date(l.dataNascimento) : undefined,
        cidade: l.cidade || '',
        endereco: normalizarEndereco({
          cep: l.cep,
          rua: l.rua,
          numero: l.numero,
          complemento: l.complemento,
          bairro: l.bairro,
          cidade: l.cidade,
          estado: l.estado
        }),
        email: l.email || '',
        planoSaude: l.operadora ? { operadora: l.operadora } : undefined
      }));

    if (pacientesParaCriar.length === 0) {
      return res.status(400).json({ erro: 'Nenhum paciente válido encontrado na planilha.' });
    }

    const criados = await Paciente.insertMany(pacientesParaCriar);
    res.status(201).json({ total: criados.length, pacientes: criados });
  } catch (err) {
    res.status(400).json({ erro: 'Erro ao importar planilha.', detalhes: err.message });
  }
}

async function removerPaciente(req, res) {
  try {
    const removido = await Paciente.findOneAndDelete({
      _id: req.params.id,
      ownerId: req.ownerId
    });
    if (!removido) {
      return res.status(404).json({ erro: 'Paciente não encontrado.' });
    }
    await Conversa.updateMany(
      { ownerId: req.ownerId, pacienteId: removido._id },
      { $set: { pacienteId: null } }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ erro: 'Erro ao excluir paciente.' });
  }
}

module.exports = {
  listarPacientes,
  obterPaciente,
  criarPaciente,
  atualizarPaciente,
  buscarPacientePorTelefone,
  buscarPacientePorNome,
  importarPacientes,
  removerPaciente,
};