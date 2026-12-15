const STATUS_CONSULTA = {
  agendada: { tipo: 'consulta_agendada', titulo: 'agendada' },
  realizada: { tipo: 'consulta_realizada', titulo: 'realizada' },
  a_remarcar: { tipo: 'consulta_a_remarcar', titulo: 'a remarcar' },
  nao_compareceu: { tipo: 'consulta_nao_compareceu', titulo: 'não compareceu' },
  cancelada: { tipo: 'consulta_cancelada', titulo: 'cancelada' }
};

const TITULO_RECEITA = {
  simples: 'Receita simples',
  controle_especial: 'Receita de controle especial'
};

function eventoReceita(r) {
  return {
    tipo: 'receita',
    id: String(r._id),
    titulo: TITULO_RECEITA[r.tipo] || 'Receita',
    data: r.emitidaEm,
    detalhe: (r.itens || []).map((i) => i.medicamento).filter(Boolean).join(', '),
    tags: [r.status === 'cancelada' ? 'cancelada' : null].filter(Boolean),
    receita: r
  };
}

const TITULO_ATESTADO = {
  afastamento: 'Atestado de afastamento',
  comparecimento: 'Declaração de comparecimento',
  acompanhante: 'Atestado de acompanhante'
};

function eventoAtestado(a) {
  return {
    tipo: 'atestado',
    id: String(a._id),
    titulo: TITULO_ATESTADO[a.tipo] || 'Atestado',
    data: a.emitidoEm,
    detalhe: a.texto,
    tags: [a.status === 'cancelado' ? 'cancelado' : null].filter(Boolean),
    atestado: a
  };
}

function buildTimelinePaciente(paciente, extras = {}) {
  const anotacoes = extras.anotacoes || [];
  const receitas = extras.receitas || [];
  const atestados = extras.atestados || [];
  const eventos = [];

  eventos.push({
    tipo: 'cadastro',
    titulo: 'Cadastro na clínica',
    data: paciente.dataCadastro,
    detalhe: 'Primeiro acesso registrado na clínica.'
  });

  paciente.consultas.forEach((c) => {
    const info = STATUS_CONSULTA[c.status] || STATUS_CONSULTA.agendada;

    eventos.push({
      tipo: info.tipo,
      titulo: `Consulta ${info.titulo} — ${c.especialidade}`,
      data: c.data,
      detalhe: [c.medico && `Com ${c.medico}.`, c.observacoes].filter(Boolean).join(' '),
      tags: [c.especialidade, c.status].filter(Boolean)
    });
  });

  paciente.conversasResumo.forEach((conv) => {
    eventos.push({
      tipo: conv.atendimento === 'humano' ? 'conversa_humano' : 'conversa_ia',
      titulo: conv.atendimento === 'humano'
        ? 'Conversa transferida para humano'
        : 'Conversa via WhatsApp',
      data: conv.data,
      detalhe: conv.detalhe || conv.resumoIA,
      tags: [conv.assunto]
    });
  });

  const idsAnotacoes = new Set(anotacoes.map((a) => String(a._id)));

  anotacoes.forEach((a) => {
    eventos.push({
      tipo: 'anotacao',
      id: String(a._id),
      agendamentoId: a.agendamentoId ? String(a.agendamentoId) : null,
      titulo: 'Anotação da consulta',
      data: a.criadaEm,
      detalhe: a.texto,
      autor: a.autorNome || '',
      autorId: a.autorId,
      medico: a.medico || '',
      especialidade: a.especialidade || '',
      consultaEm: a.consultaEm || null,
      editadaEm: a.editadaEm || null,
      receitas: receitas.filter((r) => String(r.anotacaoId) === String(a._id)),
      atestados: atestados.filter((t) => String(t.anotacaoId) === String(a._id))
    });
  });

  receitas
    .filter((r) => !r.anotacaoId || !idsAnotacoes.has(String(r.anotacaoId)))
    .forEach((r) => eventos.push(eventoReceita(r)));

  atestados
    .filter((t) => !t.anotacaoId || !idsAnotacoes.has(String(t.anotacaoId)))
    .forEach((t) => eventos.push(eventoAtestado(t)));

  return eventos.sort((a, b) => new Date(b.data) - new Date(a.data));
}

module.exports = buildTimelinePaciente;