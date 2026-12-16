const { transcreverAudio, resumirConsulta } = require('../services/consultaIAService');

const LIMITE_TRANSCRICAO = 150000;

function descreverCausas(err) {
  const partes = [];
  let atual = err.cause;
  for (let i = 0; atual && i < 5; i += 1) {
    partes.push(`${atual.code || atual.name || '-'} ${atual.message || ''}`.trim());
    atual = atual.cause;
  }
  return partes.length ? ` causa=${partes.join(' <- ')}` : '';
}

function descreverFalha(err) {
  return `status=${err.status ?? '-'} code=${err.code ?? '-'} ${err.message}${descreverCausas(err)}`;
}

function ehFalhaDeConexao(err) {
  return !err.status && /connection|timed out/i.test(err.message || '');
}

function mensagemDaFalha(err, padrao) {
  if (ehFalhaDeConexao(err)) return 'O servidor não conseguiu falar com a OpenAI. Confira a internet do servidor e o OPENAI_BASE_URL.';
  if (err.status === 401) return 'A chave da OpenAI foi recusada. Confira OPENAI_API_KEY no servidor.';
  if (err.status === 404) return 'O modelo ou o serviço de áudio não está disponível na OpenAI configurada.';
  if (err.status === 429) return 'O limite de uso da OpenAI foi atingido. Tente de novo em instantes.';
  if (err.status === 400) return 'A OpenAI não aceitou esse áudio.';
  return padrao;
}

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
    console.error('[Consulta IA] Falha ao transcrever:', descreverFalha(err));
    res.status(502).json({ erro: mensagemDaFalha(err, 'Não foi possível transcrever o áudio agora.') });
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
    console.error('[Consulta IA] Falha ao resumir:', descreverFalha(err));
    res.status(502).json({ erro: mensagemDaFalha(err, 'Não foi possível resumir a consulta agora.') });
  }
}

module.exports = { transcrever, resumir };
