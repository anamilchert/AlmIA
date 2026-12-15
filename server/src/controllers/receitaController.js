const Receita = require('../models/Receita');
const Paciente = require('../models/Paciente');
const Anotacao = require('../models/Anotacao');
const { normalizarEndereco, enderecoCompleto } = require('../utils/endereco');

const TIPOS = ['simples', 'controle_especial'];
const STATUS = ['emitida', 'cancelada'];
const VALIDADE_CONTROLE_ESPECIAL_DIAS = 30;
const DIA_MS = 24 * 60 * 60 * 1000;

function texto(valor) {
  return String(valor || '').trim();
}

function limparItens(itens) {
  if (!Array.isArray(itens)) return [];
  return itens
    .map((i) => ({
      medicamento: texto(i && i.medicamento),
      posologia: texto(i && i.posologia),
      quantidade: texto(i && i.quantidade),
    }))
    .filter((i) => i.medicamento || i.posologia || i.quantidade);
}

function validarReceita({ tipo, medico, crm, pacienteEndereco, itens }) {
  if (!TIPOS.includes(tipo)) return 'Tipo de receita inválido.';
  if (!texto(medico)) return 'Informe o médico.';
  if (!itens.length) return 'Adicione ao menos um medicamento.';
  if (itens.some((i) => !i.medicamento || !i.posologia)) {
    return 'Cada medicamento precisa de nome e posologia.';
  }
  if (tipo === 'controle_especial') {
    if (!texto(crm)) return 'O CRM do médico é obrigatório na receita de controle especial.';
    if (!enderecoCompleto(pacienteEndereco)) {
      return 'O endereço do paciente (rua, número, cidade e estado) é obrigatório na receita de controle especial.';
    }
    if (itens.some((i) => !i.quantidade)) {
      return 'Informe a quantidade de cada medicamento na receita de controle especial.';
    }
  }
  return '';
}

async function listarReceitas(req, res) {
  try {
    const { tipo, status, pacienteId } = req.query;
    const filtro = { ownerId: req.ownerId };
    if (TIPOS.includes(tipo)) filtro.tipo = tipo;
    if (STATUS.includes(status)) filtro.status = status;
    if (pacienteId) filtro.pacienteId = String(pacienteId);
    const receitas = await Receita.find(filtro).sort({ emitidaEm: -1 });
    res.json(receitas);
  } catch (err) {
    res.status(500).json({ erro: 'Erro ao listar receitas.' });
  }
}

async function criarReceita(req, res) {
  try {
    const { pacienteId, anotacaoId, tipo, medico, crm, pacienteEndereco, observacoes } = req.body;
    const itens = limparItens(req.body.itens);

    if (!pacienteId) return res.status(400).json({ erro: 'Escolha o paciente.' });

    const erro = validarReceita({ tipo, medico, crm, pacienteEndereco, itens });
    if (erro) return res.status(400).json({ erro });

    const paciente = await Paciente.findOne({ _id: pacienteId, ownerId: req.ownerId });
    if (!paciente) return res.status(404).json({ erro: 'Paciente não encontrado.' });

    if (anotacaoId) {
      const anotacao = await Anotacao.findOne({
        _id: anotacaoId,
        ownerId: req.ownerId,
        pacienteId: paciente._id,
      });
      if (!anotacao) return res.status(404).json({ erro: 'Anotação não encontrada.' });
    }

    const emitidaEm = new Date();
    const nova = await Receita.create({
      ownerId: req.ownerId,
      pacienteId: paciente._id,
      anotacaoId: anotacaoId || null,
      pacienteNome: paciente.nome,
      pacienteEndereco: normalizarEndereco(pacienteEndereco),
      tipo,
      medico: texto(medico),
      crm: texto(crm),
      itens,
      observacoes: texto(observacoes).slice(0, 500),
      emitidaEm,
      validadeAte:
        tipo === 'controle_especial'
          ? new Date(emitidaEm.getTime() + VALIDADE_CONTROLE_ESPECIAL_DIAS * DIA_MS)
          : null,
      emitidaPor: texto(req.usuarioId),
    });
    res.status(201).json(nova);
  } catch (err) {
    res.status(400).json({ erro: 'Erro ao emitir receita.', detalhes: err.message });
  }
}

async function cancelarReceita(req, res) {
  try {
    const motivo = texto(req.body && req.body.motivo);
    if (!motivo) return res.status(400).json({ erro: 'Informe o motivo do cancelamento.' });

    const cancelada = await Receita.findOneAndUpdate(
      { _id: req.params.id, ownerId: req.ownerId, status: 'emitida' },
      {
        status: 'cancelada',
        canceladaEm: new Date(),
        canceladaPor: texto(req.usuarioId),
        motivoCancelamento: motivo,
      },
      { new: true }
    );
    if (!cancelada) {
      return res.status(404).json({ erro: 'Receita não encontrada ou já cancelada.' });
    }
    res.json(cancelada);
  } catch (err) {
    res.status(500).json({ erro: 'Erro ao cancelar receita.' });
  }
}

module.exports = { listarReceitas, criarReceita, cancelarReceita, validarReceita, limparItens };
