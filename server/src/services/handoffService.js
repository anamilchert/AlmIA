const { classificarMensagem } = require('./classificadorService');
const { gerarResposta } = require('./openaiService');

function marcarHandoff(conversa, motivo, urgencia = 'media') {
  conversa.status = 'humano';
  conversa.handoffEm = new Date();
  conversa.aguardandoHumano = true;
  conversa.motivoHandoff = motivo;
  conversa.urgenciaHandoff = urgencia;
}

function aplicarAssunto(conversa, resultado) {
  if (resultado.assunto && resultado.assunto !== 'outro') {
    conversa.assunto = resultado.assunto;
  }
}

async function avaliarHandoff(conversa) {
  let resultado;
  try {
    resultado = await classificarMensagem(conversa.mensagens);
  } catch (e) {
    marcarHandoff(conversa, 'falha_ia', 'media');
    return true;
  }

  aplicarAssunto(conversa, resultado);

  if (!resultado.precisaHumano) return false;
  marcarHandoff(conversa, resultado.motivo, resultado.urgencia);
  return true;
}

async function registrarAssunto(conversa) {
  try {
    aplicarAssunto(conversa, await classificarMensagem(conversa.mensagens));
  } catch (e) {
    console.error('[Handoff] Falha ao classificar o assunto:', e.message);
  }
}

function encerrarConversa(conversa) {
  conversa.status = 'concluida';
  conversa.encerradaEm = new Date();
  conversa.aguardandoHumano = false;
}

function interpretarResposta(conversa, resposta) {
  const marcador = String(resposta || '').toUpperCase();
  if (marcador.includes('[HUMANO]')) {
    marcarHandoff(conversa, 'sem_informacao', 'media');
    return null;
  }
  if (marcador.includes('[ENCERRAR]')) {
    encerrarConversa(conversa);
    return null;
  }
  return resposta;
}

function vincularPaciente(conversa, contato) {
  if (contato.pacienteId && !conversa.pacienteId) {
    conversa.pacienteId = contato.pacienteId;
    conversa.nome = contato.nome;
    conversa.estado = 'livre';
    conversa.mensagemPendente = null;
  }
}

async function responderIA(conversa, { handoffEmFalha = true } = {}) {
  const contato = {
    pacienteId: conversa.pacienteId,
    nome: conversa.nome,
    telefone: conversa.telefone
  };
  try {
    const resposta = await gerarResposta(conversa.mensagens, {
      ownerId: conversa.ownerId,
      contato
    });
    vincularPaciente(conversa, contato);
    return interpretarResposta(conversa, resposta);
  } catch (e) {
    vincularPaciente(conversa, contato);
    console.error('[IA] Falha ao responder na conversa', String(conversa._id), '-', e.message);
    if (handoffEmFalha) marcarHandoff(conversa, 'falha_ia', 'media');
    return null;
  }
}

module.exports = { avaliarHandoff, registrarAssunto, responderIA, marcarHandoff };