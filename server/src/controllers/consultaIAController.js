const { transcreverAudio, resumirConsulta } = require('../services/consultaIAService');

const LIMITE_TRANSCRICAO = 150000;

async function transcrever(req, res) {
  try {
    const arquivo = req.file;
    if (!arquivo || !arquivo.buffer || !arquivo.buffer.length) {
      return res.status(400).json({ erro: 'Envie o áudio da consulta.' });
    }
    if (!String(arquivo.mimetype || '').startsWith('audio/')) {
      return res.status(400).json({ erro: 'O arquivo enviado não é um áudio.' });
    }

    const texto = await transcreverAudio({ buffer: arquivo.buffer, mimetype: arquivo.mimetype });
    res.json({ texto });
  } catch (err) {
    console.error('[Consulta IA] Falha ao transcrever:', err.message);
    res.status(502).json({ erro: 'Não foi possível transcrever o áudio agora.' });
  }
}

async function resumir(req, res) {
  try {
    const transcricao = String((req.body && req.body.transcricao) || '').trim();
    if (!transcricao) {
      return res.status(400).json({ erro: 'Não há conversa para resumir.' });
    }
    if (transcricao.length > LIMITE_TRANSCRICAO) {
      return res.status(400).json({ erro: 'A gravação é longa demais para resumir.' });
    }

    const resumo = await resumirConsulta(transcricao);
    if (!resumo) {
      return res.status(422).json({ erro: 'Não encontrei conteúdo clínico na gravação.' });
    }
    res.json({ resumo });
  } catch (err) {
    console.error('[Consulta IA] Falha ao resumir:', err.message);
    res.status(502).json({ erro: 'Não foi possível resumir a consulta agora.' });
  }
}

module.exports = { transcrever, resumir };
