const Conversa = require('../models/Conversa');
const { enviarMensagemWhatsapp } = require('../services/whatsappService');
const { avaliarHandoff, registrarAssunto, responderIA } = require('../services/handoffService');
const Paciente = require('../models/Paciente');
const { buscarPacientePorTelefone, buscarPacientePorNome } = require('./pacienteController');
const { numeroBloqueado } = require('../utils/numerosBloqueados');
const detectaIntencaoAgendamento = require('../utils/detectaIntencaoAgendamento');
const interpretarData = require('../utils/interpretarData');

const HANDOFF_NA_PRIMEIRA_FALA = false;
const SAUDACAO = 'Olá! Como posso ajudar você hoje?';
const PEDIR_NOME = 'Claro! Preciso do seu nome completo.';
const PEDIR_NASCIMENTO = 'Poderia informar sua data de nascimento?';
const DATA_INVALIDA = 'Não consegui entender a data. Pode informar no formato dd/mm/aaaa?';

function verificarWebhook(req, res) {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  res.sendStatus(403);
}

// Devolve o texto a enviar ao paciente durante o cadastro,
// ou null quando a conversa deve seguir para a IA.
async function conduzirCadastro(conversa, texto, ownerId) {
  if (conversa.estado === 'coletando_nome') {
    conversa.nome = texto;
    const existente = await buscarPacientePorNome(texto, ownerId);
    if (existente) {
      conversa.pacienteId = existente._id;
      conversa.estado = 'livre';
      conversa.mensagemPendente = null;
      return null;
    }
    conversa.estado = 'coletando_nascimento';
    return PEDIR_NASCIMENTO;
  }

  if (conversa.estado === 'coletando_nascimento') {
    const dataNascimento = interpretarData(texto);
    if (!dataNascimento) return DATA_INVALIDA;

    let paciente = await buscarPacientePorNome(conversa.nome, ownerId);
    if (!paciente) {
      paciente = await Paciente.create({
        ownerId,
        nome: conversa.nome,
        telefone: conversa.telefone,
        dataNascimento,
        consultas: [],
        conversasResumo: []
      });
    }
    conversa.pacienteId = paciente._id;
    conversa.estado = 'livre';
    conversa.mensagemPendente = null;
    return null;
  }

  if (!conversa.pacienteId && detectaIntencaoAgendamento(texto)) {
    conversa.estado = 'coletando_nome';
    conversa.mensagemPendente = texto;
    return PEDIR_NOME;
  }

  return null;
}

async function receberMensagem(req, res) {
  try {
    const entry = req.body.entry?.[0];
    const change = entry?.changes?.[0];
    const mensagemRecebida = change?.value?.messages?.[0];

    if (!mensagemRecebida) {
      return res.sendStatus(200);
    }

    const ownerId = process.env.WHATSAPP_OWNER_ID;
    if (!ownerId) {
      console.error('[WhatsApp] WHATSAPP_OWNER_ID não configurado; mensagem ignorada');
      return res.sendStatus(200);
    }

    const numeroPaciente = mensagemRecebida.from;

    if (numeroBloqueado(numeroPaciente)) {
      console.log('[WhatsApp] Mensagem de número bloqueado ignorada');
      return res.sendStatus(200);
    }

    const textoRecebido = (mensagemRecebida.text?.body || '').trim();
    const nomeContato = change.value.contacts?.[0]?.profile?.name || numeroPaciente;

    if (!textoRecebido) {
      try {
        await enviarMensagemWhatsapp(
          numeroPaciente,
          'No momento só consigo entender mensagens de texto. Pode escrever sua dúvida?'
        );
      } catch (e) {
        console.error('Falha ao avisar sobre mensagem não suportada:', e.message);
      }
      return res.sendStatus(200);
    }

    let conversa = await Conversa.findOne({
      ownerId: ownerId,
      telefone: numeroPaciente,
      status: { $ne: 'concluida' }
    });

    if (!conversa) {
      const pacienteExistente = await buscarPacientePorTelefone(numeroPaciente, ownerId);
      conversa = await Conversa.create({
        ownerId: ownerId,
        nome: pacienteExistente ? pacienteExistente.nome : nomeContato,
        telefone: numeroPaciente,
        pacienteId: pacienteExistente ? pacienteExistente._id : null,
        mensagens: []
      });
    }

    const primeiraFala = !conversa.mensagens.some((m) => m.remetente === 'bot');
    conversa.mensagens.push({ remetente: 'paciente', texto: textoRecebido });

    if (conversa.status === 'ia') {
      try {
        const avaliarAgora = HANDOFF_NA_PRIMEIRA_FALA || !primeiraFala;
        if (!avaliarAgora) await registrarAssunto(conversa);
        const encaminhou = avaliarAgora && (await avaliarHandoff(conversa));

        if (!encaminhou) {
          let resposta = await conduzirCadastro(conversa, textoRecebido, ownerId);
          if (!resposta) {
            resposta = await responderIA(conversa, { handoffEmFalha: avaliarAgora });
          }
          if (!resposta && conversa.status === 'ia') resposta = SAUDACAO;

          if (resposta) {
            conversa.mensagens.push({ remetente: 'bot', texto: resposta });
            await enviarMensagemWhatsapp(numeroPaciente, resposta);
          }
        }
      } catch (e) {
        console.error('[IA] Falha ao responder no WhatsApp:', e.message);
      }
    }

    conversa.ultimaMensagemEm = new Date();
    await conversa.save();

    res.sendStatus(200);
  } catch (err) {
    console.error('Erro no webhook do WhatsApp:', err.message);
    res.sendStatus(500);
  }
}

module.exports = { verificarWebhook, receberMensagem };