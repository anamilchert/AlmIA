const Bloqueio = require('../models/Bloqueio');
const { diaDe, normalizarBloqueio } = require('../utils/bloqueios');

async function listarBloqueios(req, res) {
  try {
    const bloqueios = await Bloqueio.find({ ownerId: req.ownerId }).sort({ inicio: 1, horaInicio: 1 });
    res.json(bloqueios);
  } catch (err) {
    res.status(500).json({ erro: 'Erro ao listar bloqueios.' });
  }
}

async function criarBloqueio(req, res) {
  try {
    const resultado = normalizarBloqueio(req.body);
    if (resultado.erro) return res.status(400).json({ erro: resultado.erro });

    if (resultado.bloqueio.fim < diaDe(new Date())) {
      return res.status(400).json({ erro: 'Não dá para bloquear dias que já passaram.' });
    }

    const novo = await Bloqueio.create({
      ...resultado.bloqueio,
      ownerId: req.ownerId,
      criadoPorId: String(req.usuarioId || '')
    });
    res.status(201).json(novo);
  } catch (err) {
    res.status(500).json({ erro: 'Erro ao bloquear a agenda.' });
  }
}

async function removerBloqueio(req, res) {
  try {
    const removido = await Bloqueio.findOneAndDelete({ _id: req.params.id, ownerId: req.ownerId });
    if (!removido) return res.status(404).json({ erro: 'Bloqueio não encontrado.' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ erro: 'Erro ao liberar a agenda.' });
  }
}

module.exports = { listarBloqueios, criarBloqueio, removerBloqueio };
