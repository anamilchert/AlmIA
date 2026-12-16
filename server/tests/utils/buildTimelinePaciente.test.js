const buildTimelinePaciente = require('../../src/utils/buildTimelinePaciente');

const base = { dataCadastro: '2024-03-15', consultas: [], conversasResumo: [] };

describe('buildTimelinePaciente', () => {
  it('sempre inclui o evento de cadastro', () => {
    const timeline = buildTimelinePaciente(base);
    expect(timeline).toHaveLength(1);
    expect(timeline[0]).toMatchObject({ tipo: 'cadastro', titulo: 'Cadastro na clínica' });
  });

  it('monta a consulta com título, detalhe e tags', () => {
    const paciente = {
      ...base,
      consultas: [{
        especialidade: 'Ortopedia', medico: 'Dr. Ricardo', data: '2025-03-12',
        status: 'realizada', observacoes: 'Pedido de raio-x.',
      }],
    };
    const evento = buildTimelinePaciente(paciente).find((e) => e.tipo === 'consulta_realizada');
    expect(evento.titulo).toBe('Consulta realizada — Ortopedia');
    expect(evento.detalhe).toBe('Com Dr. Ricardo. Pedido de raio-x.');
    expect(evento.tags).toEqual(['Ortopedia', 'realizada']);
  });

  it('trata status desconhecido como agendada e detalhe vazio sem médico', () => {
    const paciente = {
      ...base,
      consultas: [{ especialidade: 'Geral', data: '2025-01-01', status: 'xyz' }],
    };
    const evento = buildTimelinePaciente(paciente).find((e) => e.tipo === 'consulta_agendada');
    expect(evento.titulo).toBe('Consulta agendada — Geral');
    expect(evento.detalhe).toBe('');
  });

  it('diferencia conversa com humano e conversa com IA', () => {
    const paciente = {
      ...base,
      conversasResumo: [
        { data: '2025-02-01', atendimento: 'humano', detalhe: 'Remarcação', assunto: 'Remarcar' },
        { data: '2025-02-02', atendimento: 'ia', resumoIA: 'Dúvida sobre convênio', assunto: 'Convênio' },
      ],
    };
    const timeline = buildTimelinePaciente(paciente);
    const humano = timeline.find((e) => e.tipo === 'conversa_humano');
    const ia = timeline.find((e) => e.tipo === 'conversa_ia');
    expect(humano.titulo).toBe('Conversa transferida para humano');
    expect(ia.titulo).toBe('Conversa via WhatsApp');
    expect(ia.detalhe).toBe('Dúvida sobre convênio'); // usa resumoIA quando não há detalhe
  });

  it('ordena do evento mais recente para o mais antigo', () => {
    const paciente = {
      ...base,
      consultas: [{ especialidade: 'Ortopedia', data: '2026-05-26', status: 'agendada' }],
      conversasResumo: [{ data: '2025-03-10', atendimento: 'ia', assunto: 'Convênio' }],
    };
    const datas = buildTimelinePaciente(paciente).map((e) => e.data);
    expect(datas).toEqual(['2026-05-26', '2025-03-10', '2024-03-15']);
  });

  describe('anotações e receitas', () => {
    const anotacao = {
      _id: 'a1', texto: 'Dor no joelho há 2 semanas.', criadaEm: '2026-12-10T15:30:00.000Z',
      autorNome: 'Dr. Ricardo', autorId: 'u1', medico: 'Dr. Ricardo', especialidade: 'Ortopedia',
      consultaEm: '2026-12-10T15:00:00.000Z', editadaEm: null,
    };
    const receitaLigada = {
      _id: 'r1', anotacaoId: 'a1', tipo: 'simples', status: 'emitida', emitidaEm: '2026-12-10T15:40:00.000Z',
      itens: [{ medicamento: 'Dipirona 500mg', posologia: '1 cp' }],
    };
    const receitaSolta = {
      _id: 'r2', anotacaoId: null, tipo: 'controle_especial', status: 'cancelada', emitidaEm: '2026-12-11T10:00:00.000Z',
      itens: [{ medicamento: 'Clonazepam 2mg', posologia: '1 cp' }, { medicamento: 'Outro', posologia: '1 cp' }],
    };

    it('inclui a anotação com a data automática e o contexto da consulta', () => {
      const evento = buildTimelinePaciente(base, { anotacoes: [anotacao] }).find((e) => e.tipo === 'anotacao');
      expect(evento).toMatchObject({
        id: 'a1',
        titulo: 'Anotação da consulta',
        data: '2026-12-10T15:30:00.000Z',
        detalhe: 'Dor no joelho há 2 semanas.',
        autor: 'Dr. Ricardo',
        autorId: 'u1',
        medico: 'Dr. Ricardo',
        especialidade: 'Ortopedia',
        receitas: [],
      });
    });

    it('expõe a consulta da agenda a que a anotação pertence', () => {
      const ligada = { ...anotacao, agendamentoId: 'ag1' };
      const evento = buildTimelinePaciente(base, { anotacoes: [ligada] }).find((e) => e.tipo === 'anotacao');
      expect(evento.agendamentoId).toBe('ag1');
      const solta = buildTimelinePaciente(base, { anotacoes: [anotacao] }).find((e) => e.tipo === 'anotacao');
      expect(solta.agendamentoId).toBeNull();
    });

    it('agrupa as receitas ligadas dentro da anotação, sem duplicar na linha do tempo', () => {
      const timeline = buildTimelinePaciente(base, { anotacoes: [anotacao], receitas: [receitaLigada] });
      expect(timeline.find((e) => e.tipo === 'anotacao').receitas).toEqual([receitaLigada]);
      expect(timeline.filter((e) => e.tipo === 'receita')).toHaveLength(0);
    });

    it('mostra a receita sem anotação como evento próprio', () => {
      const evento = buildTimelinePaciente(base, { receitas: [receitaSolta] }).find((e) => e.tipo === 'receita');
      expect(evento).toMatchObject({
        id: 'r2',
        titulo: 'Receita de controle especial',
        detalhe: 'Clonazepam 2mg, Outro',
        tags: ['cancelada'],
        receita: receitaSolta,
      });
    });

    it('receita ligada a uma anotação que não aparece vira evento próprio', () => {
      const timeline = buildTimelinePaciente(base, { receitas: [receitaLigada] });
      expect(timeline.filter((e) => e.tipo === 'receita')).toHaveLength(1);
    });

    it('agrupa atestados ligados dentro da anotação e mostra os soltos como evento', () => {
      const ligado = { _id: 't1', anotacaoId: 'a1', tipo: 'afastamento', status: 'emitido', emitidoEm: '2026-12-10T15:45:00.000Z', texto: 'Atesto 3 dias.' };
      const solto = { _id: 't2', anotacaoId: null, tipo: 'comparecimento', status: 'cancelado', emitidoEm: '2026-12-12T09:00:00.000Z', texto: 'Compareceu.' };
      const timeline = buildTimelinePaciente(base, { anotacoes: [anotacao], atestados: [ligado, solto] });

      expect(timeline.find((e) => e.tipo === 'anotacao').atestados).toEqual([ligado]);
      const eventos = timeline.filter((e) => e.tipo === 'atestado');
      expect(eventos).toHaveLength(1);
      expect(eventos[0]).toMatchObject({
        id: 't2', titulo: 'Declaração de comparecimento', detalhe: 'Compareceu.', tags: ['cancelado'], atestado: solto,
      });
    });

    it('atestado ligado a uma anotação que não aparece vira evento próprio', () => {
      const ligado = { _id: 't1', anotacaoId: 'a1', tipo: 'acompanhante', status: 'emitido', emitidoEm: '2026-12-10T15:45:00.000Z', texto: 'x' };
      const timeline = buildTimelinePaciente(base, { atestados: [ligado] });
      expect(timeline.find((e) => e.tipo === 'atestado').titulo).toBe('Atestado de acompanhante');
    });

    it('ordena tudo do mais recente para o mais antigo', () => {
      const timeline = buildTimelinePaciente(base, { anotacoes: [anotacao], receitas: [receitaSolta] });
      expect(timeline.map((e) => e.tipo)).toEqual(['receita', 'anotacao', 'cadastro']);
    });
  });
});
