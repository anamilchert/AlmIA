const Atestado = require('../models/Atestado');
const Paciente = require('../models/Paciente');
const Anotacao = require('../models/Anotacao');
const { registrarUsoCid } = require('./cidController');

const TIPOS = ['afastamento', 'comparecimento', 'acompanhante'];
const STATUS = ['emitido', 'cancelado'];
const LIMITE_TEXTO = 2000;
const MAX_DIAS = 365;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

function texto(valor) {
  return String(valor || '').trim();
}

function lerData(valor) {
  if (!valor) return null;
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? null : data;
}

function validarAtestado(dados) {
  const { tipo, medico, data, diasAfastamento, horaInicio, horaFim, acompanhanteNome } = dados;
  if (!TIPOS.includes(tipo)) return 'Tipo de atestado inválido.';
  if (!texto(medico)) return 'Informe o médico.';
  if (!lerData(data)) return 'Informe a data.';
  if (!texto(dados.texto)) return 'O texto do atestado não pode ficar vazio.';

  if (tipo === 'afastamento') {
    const dias = Number(diasAfastamento);
    if (!Number.isInteger(dias) || dias < 1 || dias > MAX_DIAS) {
      return `Informe os dias de afastamento (de 1 a ${MAX_DIAS}).`;
    }
  }

  if (tipo === 'acompanhante' && !texto(acompanhanteNome)) {
    return 'Informe o nome do acompanhante.';
  }

  if (tipo !== 'afastamento') {
    const inicio = texto(horaInicio);
    const fim = texto(horaFim);
    if ((inicio && !HORA.test(inicio)) || (fim && !HORA.test(fim))) return 'Horário inválido.';
    if (inicio && fim && fim <= inicio) return 'O horário de saída deve ser depois da entrada.';
  }

  if (texto(dados.cid) && !dados.cidAutorizado) {
    return 'Marque a autorização do paciente para informar o CID.';
  }

  return '';
}

async function listarAtestados(req, res) {
  try {
    const { tipo, status, pacienteId } = req.query;
    const filtro = { ownerId: req.ownerId };
    if (TIPOS.includes(tipo)) filtro.tipo = tipo;
    if (STATUS.includes(status)) filtro.status = status;
    if (pacienteId) filtro.pacienteId = String(pacienteId);
    const atestados = await Atestado.find(filtro).sort({ emitidoEm: -1 });
    res.json(atestados);
  } catch (err) {
    res.status(500).json({ erro: 'Erro ao listar atestados.' });
  }
}

async function criarAtestado(req, res) {
  try {
    const { pacienteId, anotacaoId, tipo } = req.body;

    if (!pacienteId) return res.status(400).json({ erro: 'Escolha o paciente.' });

    const erro = validarAtestado(req.body);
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

    const afastamento = tipo === 'afastamento';
    const cid = afastamento ? texto(req.body.cid) : '';

    const novo = await Atestado.create({
      ownerId: req.ownerId,
      pacienteId: paciente._id,
      anotacaoId: anotacaoId || null,
      pacienteNome: paciente.nome,
      tipo,
      medico: texto(req.body.medico),
      crm: texto(req.body.crm),
      data: lerData(req.body.data),
      diasAfastamento: afastamento ? Number(req.body.diasAfastamento) : null,
      horaInicio: afastamento ? '' : texto(req.body.horaInicio),
      horaFim: afastamento ? '' : texto(req.body.horaFim),
      acompanhanteNome: tipo === 'acompanhante' ? texto(req.body.acompanhanteNome) : '',
      cid,
      cidAutorizado: Boolean(cid),
      texto: texto(req.body.texto).slice(0, LIMITE_TEXTO),
      emitidoPor: texto(req.usuarioId),
    });
    if (cid) {
      try {
        await registrarUsoCid(req.ownerId, cid);
      } catch (e) {
        void e;
      }
    }
    res.status(201).json(novo);
  } catch (err) {
    res.status(400).json({ erro: 'Erro ao emitir atestado.', detalhes: err.message });
  }
}

async function cancelarAtestado(req, res) {
  try {
    const motivo = texto(req.body && req.body.motivo);
    if (!motivo) return res.status(400).json({ erro: 'Informe o motivo do cancelamento.' });

    const cancelado = await Atestado.findOneAndUpdate(
      { _id: req.params.id, ownerId: req.ownerId, status: 'emitido' },
      {
        status: 'cancelado',
        canceladoEm: new Date(),
        canceladoPor: texto(req.usuarioId),
        motivoCancelamento: motivo,
      },
      { new: true }
    );
    if (!cancelado) {
      return res.status(404).json({ erro: 'Atestado não encontrado ou já cancelado.' });
    }
    res.json(cancelado);
  } catch (err) {
    res.status(500).json({ erro: 'Erro ao cancelar atestado.' });
  }
}

module.exports = { listarAtestados, criarAtestado, cancelarAtestado, validarAtestado };
