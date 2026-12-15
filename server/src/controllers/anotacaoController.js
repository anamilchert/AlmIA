const Anotacao = require('../models/Anotacao');
const Paciente = require('../models/Paciente');
const Agendamento = require('../models/Agendamento');
const Receita = require('../models/Receita');
const Atestado = require('../models/Atestado');
const Usuario = require('../models/Usuario');

const LIMITE_TEXTO = 5000;

function lerTexto(valor) {
  return String(valor == null ? '' : valor).trim().slice(0, LIMITE_TEXTO);
}

async function nomeDoUsuario(usuarioId) {
  try {
    const usuario = await Usuario.findById(usuarioId).select('nome');
    return usuario && usuario.nome ? usuario.nome : '';
  } catch (err) {
    return '';
  }
}

async function criarAnotacao(req, res) {
  try {
    const { pacienteId, agendamentoId } = req.body || {};
    const texto = lerTexto(req.body && req.body.texto);

    if (!pacienteId) return res.status(400).json({ erro: 'Escolha o paciente.' });
    if (!texto) return res.status(400).json({ erro: 'Escreva a anotação.' });

    const paciente = await Paciente.findOne({ _id: pacienteId, ownerId: req.ownerId });
    if (!paciente) return res.status(404).json({ erro: 'Paciente não encontrado.' });

    const contexto = {};
    if (agendamentoId) {
      const agendamento = await Agendamento.findOne({ _id: agendamentoId, ownerId: req.ownerId });
      if (!agendamento) return res.status(404).json({ erro: 'Agendamento não encontrado.' });
      contexto.agendamentoId = agendamento._id;
      contexto.especialidade = agendamento.especialidade;
      contexto.medico = agendamento.medico;
      contexto.consultaEm = agendamento.data;
    }

    const nova = await Anotacao.create({
      ownerId: req.ownerId,
      pacienteId: paciente._id,
      ...contexto,
      texto,
      autorId: String(req.usuarioId),
      autorNome: await nomeDoUsuario(req.usuarioId),
      criadaEm: new Date(),
    });
    res.status(201).json(nova);
  } catch (err) {
    res.status(400).json({ erro: 'Erro ao salvar anotação.', detalhes: err.message });
  }
}

async function buscarAnotacaoDoAutor(req, res) {
  const anotacao = await Anotacao.findOne({ _id: req.params.id, ownerId: req.ownerId });
  if (!anotacao) {
    res.status(404).json({ erro: 'Anotação não encontrada.' });
    return null;
  }
  if (String(anotacao.autorId) !== String(req.usuarioId)) {
    res.status(403).json({ erro: 'Só quem escreveu a anotação pode alterá-la.' });
    return null;
  }
  return anotacao;
}

async function atualizarAnotacao(req, res) {
  try {
    const texto = lerTexto(req.body && req.body.texto);
    if (!texto) return res.status(400).json({ erro: 'Escreva a anotação.' });

    const anotacao = await buscarAnotacaoDoAutor(req, res);
    if (!anotacao) return undefined;

    anotacao.texto = texto;
    anotacao.editadaEm = new Date();
    await anotacao.save();
    return res.json(anotacao);
  } catch (err) {
    return res.status(500).json({ erro: 'Erro ao atualizar anotação.' });
  }
}

async function removerAnotacao(req, res) {
  try {
    const anotacao = await buscarAnotacaoDoAutor(req, res);
    if (!anotacao) return undefined;

    await Receita.updateMany(
      { ownerId: req.ownerId, anotacaoId: anotacao._id },
      { $set: { anotacaoId: null } }
    );
    await Atestado.updateMany(
      { ownerId: req.ownerId, anotacaoId: anotacao._id },
      { $set: { anotacaoId: null } }
    );
    await Anotacao.deleteOne({ _id: anotacao._id, ownerId: req.ownerId });
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ erro: 'Erro ao excluir anotação.' });
  }
}

module.exports = { criarAnotacao, atualizarAnotacao, removerAnotacao };
