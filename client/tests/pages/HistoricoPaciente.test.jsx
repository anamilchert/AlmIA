import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import HistoricoPaciente from '../../src/pages/HistoricoPaciente/HistoricoPaciente';
import { obterPaciente, atualizarPaciente, listarPacientes } from '../../src/api/pacienteApi';
import { criarAnotacao, atualizarAnotacao, removerAnotacao } from '../../src/api/anotacaoApi';
import { criarReceita } from '../../src/api/receitaApi';
import { criarAtestado } from '../../src/api/atestadoApi';
import { getClinicConfig } from '../../src/api/clinicConfigApi';
import { useAuth } from '../../src/context/AuthContext';

vi.mock('../../src/api/pacienteApi', () => ({
  obterPaciente: vi.fn(),
  atualizarPaciente: vi.fn(),
  listarPacientes: vi.fn(),
}));
vi.mock('../../src/api/anotacaoApi', () => ({
  criarAnotacao: vi.fn(),
  atualizarAnotacao: vi.fn(),
  removerAnotacao: vi.fn(),
}));
vi.mock('../../src/api/receitaApi', () => ({ criarReceita: vi.fn() }));
vi.mock('../../src/api/atestadoApi', () => ({ criarAtestado: vi.fn() }));
vi.mock('../../src/api/clinicConfigApi', () => ({ getClinicConfig: vi.fn() }));
vi.mock('../../src/context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../../src/api/cepApi', () => ({ buscarCep: vi.fn() }));
vi.mock('../../src/pages/HistoricoPaciente/GravadorConsulta', async () => {
  const { createElement } = await import('react');
  return {
    default: ({ onResumo }) =>
      createElement('button', { type: 'button', onClick: () => onResumo('Queixa principal: dor no joelho.') }, 'Simular resumo da IA'),
  };
});

const ENDERECO = {
  cep: '89201-100', rua: 'Rua A', numero: '10', complemento: 'ap 5', bairro: 'Centro', cidade: 'Joinville', estado: 'SC',
};

function paciente(extra = {}) {
  return {
    _id: 'p1',
    nome: 'Maria Silva',
    telefone: '5547999999999',
    dataCadastro: '2026-01-10T12:00:00.000Z',
    consultas: [],
    ...extra,
  };
}

function resposta(extra, timeline = []) {
  return { paciente: paciente(extra), timeline, stats: { consultas: 0, especialidades: 0 } };
}

function renderizar(rota = '/pacientes/p1') {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <Routes>
        <Route path="/pacientes/:id" element={<HistoricoPaciente />} />
      </Routes>
    </MemoryRouter>
  );
}

async function abrirEdicao() {
  await userEvent.click(await screen.findByRole('button', { name: 'Editar dados do paciente' }));
  return screen.getByRole('heading', { name: 'Editar paciente' }).closest('form');
}

const GESTOR = { id: 'u1', nome: 'Dr. Ricardo', papel: 'gestor' };

beforeEach(() => {
  vi.clearAllMocks();
  useAuth.mockReturnValue({ usuario: GESTOR });
  listarPacientes.mockResolvedValue([]);
  getClinicConfig.mockResolvedValue({
    dadosGerais: { nomeClinica: 'Clínica São Lucas' },
    medicos: [{ nome: 'Dr. Ricardo', especialidade: 'Ortopedia', crm: 'CRM/SC 111' }],
  });
});

describe('HistoricoPaciente — dados pessoais', () => {
  it('mostra "Não informado" nos dados que faltam', async () => {
    obterPaciente.mockResolvedValue(resposta());
    renderizar();

    expect(await screen.findByText('5547999999999')).toBeInTheDocument();
    expect(screen.getAllByText('Não informado').length).toBeGreaterThanOrEqual(4);
  });

  it('mostra o endereço em linhas', async () => {
    obterPaciente.mockResolvedValue(resposta({ endereco: ENDERECO, cidade: 'Joinville' }));
    renderizar();

    expect(await screen.findByText('Rua A, 10, ap 5')).toBeInTheDocument();
    expect(screen.getByText('Centro')).toBeInTheDocument();
    expect(screen.getByText('Joinville/SC · CEP 89201-100')).toBeInTheDocument();
  });

  it('mostra a data de nascimento sem trocar o dia', async () => {
    obterPaciente.mockResolvedValue(resposta({ dataNascimento: '2004-01-11T12:00:00.000Z' }));
    renderizar();

    expect(await screen.findByText(/^11\/01\/2004/)).toBeInTheDocument();
  });
});

describe('HistoricoPaciente — editar paciente', () => {
  it('abre o formulário com todos os dados preenchidos', async () => {
    obterPaciente.mockResolvedValue(
      resposta({
        email: 'maria@x.com',
        cpf: '123.456.789-00',
        dataNascimento: '2004-01-11T12:00:00.000Z',
        endereco: ENDERECO,
        planoSaude: { operadora: 'Amil', carteirinha: '999', validade: '12/2027' },
        observacoesInternas: 'Prefere manhã',
      })
    );
    renderizar();
    const form = within(await abrirEdicao());

    expect(form.getByLabelText('Nome completo')).toHaveValue('Maria Silva');
    expect(form.getByLabelText('Data de nascimento')).toHaveValue('2004-01-11');
    expect(form.getByLabelText('Telefone')).toHaveValue('5547999999999');
    expect(form.getByLabelText('E-mail')).toHaveValue('maria@x.com');
    expect(form.getByLabelText('CPF')).toHaveValue('123.456.789-00');
    expect(form.getByLabelText('Rua')).toHaveValue('Rua A');
    expect(form.getByLabelText('Estado')).toHaveValue('SC');
    expect(form.getByLabelText('Operadora')).toHaveValue('Amil');
    expect(form.getByLabelText('Carteirinha')).toHaveValue('999');
    expect(form.getByLabelText('Validade')).toHaveValue('12/2027');
    expect(form.getByLabelText('Observações internas')).toHaveValue('Prefere manhã');
  });

  it('salva as alterações e atualiza o perfil', async () => {
    obterPaciente.mockResolvedValue(resposta());
    atualizarPaciente.mockResolvedValue(
      paciente({ nome: 'Maria Souza', email: 'nova@x.com', endereco: ENDERECO, cidade: 'Joinville' })
    );
    renderizar();
    const form = within(await abrirEdicao());

    await userEvent.clear(form.getByLabelText('Nome completo'));
    await userEvent.type(form.getByLabelText('Nome completo'), 'Maria Souza');
    await userEvent.type(form.getByLabelText('E-mail'), 'nova@x.com');
    await userEvent.type(form.getByLabelText('Rua'), 'Rua A');
    await userEvent.type(form.getByLabelText('Número'), '10');
    await userEvent.type(form.getByLabelText('Cidade'), 'Joinville');
    await userEvent.selectOptions(form.getByLabelText('Estado'), 'SC');
    await userEvent.click(form.getByRole('button', { name: 'Salvar alterações' }));

    expect(atualizarPaciente).toHaveBeenCalledWith(
      'p1',
      expect.objectContaining({
        nome: 'Maria Souza',
        email: 'nova@x.com',
        endereco: expect.objectContaining({ rua: 'Rua A', numero: '10', cidade: 'Joinville', estado: 'SC' }),
        planoSaude: { operadora: '', carteirinha: '', validade: '' },
      })
    );
    expect(await screen.findByText('nova@x.com')).toBeInTheDocument();
    expect(screen.getByText('Rua A, 10, ap 5')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Editar paciente' })).not.toBeInTheDocument();
  });

  it('não deixa salvar sem nome', async () => {
    obterPaciente.mockResolvedValue(resposta());
    renderizar();
    const form = within(await abrirEdicao());

    await userEvent.clear(form.getByLabelText('Nome completo'));
    await userEvent.click(form.getByRole('button', { name: 'Salvar alterações' }));

    expect(await screen.findByText('Informe o nome do paciente.')).toBeInTheDocument();
    expect(atualizarPaciente).not.toHaveBeenCalled();
  });

  it('cancelar fecha sem salvar', async () => {
    obterPaciente.mockResolvedValue(resposta());
    renderizar();
    const form = within(await abrirEdicao());

    await userEvent.type(form.getByLabelText('E-mail'), 'x@x.com');
    await userEvent.click(form.getByRole('button', { name: 'Cancelar' }));

    expect(atualizarPaciente).not.toHaveBeenCalled();
    expect(screen.queryByRole('heading', { name: 'Editar paciente' })).not.toBeInTheDocument();
  });

  it('mostra o erro do servidor e mantém o formulário aberto', async () => {
    obterPaciente.mockResolvedValue(resposta());
    atualizarPaciente.mockRejectedValue(new Error('Erro ao atualizar paciente'));
    renderizar();
    const form = within(await abrirEdicao());

    await userEvent.click(form.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => expect(screen.getByText('Erro ao atualizar paciente')).toBeInTheDocument());
    expect(screen.getByRole('heading', { name: 'Editar paciente' })).toBeInTheDocument();
  });
});

const RECEITA = {
  _id: 'r1', tipo: 'simples', medico: 'Dr. Ricardo', crm: 'CRM/SC 111', pacienteNome: 'Maria Silva', status: 'emitida',
  emitidaEm: '2026-12-15T15:40:00.000Z', itens: [{ medicamento: 'Dipirona 500mg', posologia: '1 cp a cada 6 horas', quantidade: '' }],
};

const ANOTACAO = {
  tipo: 'anotacao', id: 'a1', titulo: 'Anotação da consulta', data: '2026-12-15T15:30:00.000Z',
  detalhe: 'Dor no joelho há duas semanas.', autor: 'Dr. Ricardo', autorId: 'u1', medico: 'Dr. Ricardo',
  especialidade: 'Ortopedia', consultaEm: '2026-12-15T15:00:00.000Z', editadaEm: null, receitas: [],
};

describe('HistoricoPaciente — linha do tempo', () => {
  it('não tem mais a aba Agendamentos duplicada', async () => {
    obterPaciente.mockResolvedValue(resposta());
    renderizar();

    await screen.findByText('Linha do tempo — interações');
    expect(screen.queryByText('Agendamentos')).not.toBeInTheDocument();
  });

  it('mostra a anotação com autor, contexto da consulta e texto', async () => {
    obterPaciente.mockResolvedValue(resposta({}, [ANOTACAO]));
    renderizar();

    expect(await screen.findByText('Dor no joelho há duas semanas.')).toBeInTheDocument();
    expect(screen.getByText(/^Dr\. Ricardo · Ortopedia · consulta de/)).toBeInTheDocument();
    expect(screen.getByText('por Dr. Ricardo')).toBeInTheDocument();
  });

  it('mostra receita sem anotação como evento e abre a prévia', async () => {
    const solta = { tipo: 'receita', id: 'r1', titulo: 'Receita simples', data: RECEITA.emitidaEm, detalhe: 'Dipirona 500mg', tags: [], receita: RECEITA };
    obterPaciente.mockResolvedValue(resposta({}, [solta]));
    renderizar();

    await userEvent.click(await screen.findByRole('button', { name: /Ver receita/ }));

    expect(await screen.findByRole('button', { name: /Imprimir/ })).toBeInTheDocument();
  });
});

describe('HistoricoPaciente — anotações', () => {
  it('o gestor vê o botão Nova anotação; a recepção não', async () => {
    obterPaciente.mockResolvedValue(resposta());
    const { unmount } = renderizar();
    expect(await screen.findByRole('button', { name: /Nova anotação/ })).toBeInTheDocument();
    unmount();

    useAuth.mockReturnValue({ usuario: { id: 'u2', papel: 'recepcao' } });
    renderizar();
    await screen.findByText('Linha do tempo — interações');
    expect(screen.queryByRole('button', { name: /Nova anotação/ })).not.toBeInTheDocument();
  });

  it('salva uma nova anotação e recarrega a linha do tempo', async () => {
    obterPaciente
      .mockResolvedValueOnce(resposta())
      .mockResolvedValue(resposta({}, [ANOTACAO]));
    criarAnotacao.mockResolvedValue({});
    renderizar();

    await userEvent.click(await screen.findByRole('button', { name: /Nova anotação/ }));
    expect(screen.getByText(/registradas automaticamente/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Nova anotação'), 'Dor no joelho há duas semanas.');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar anotação' }));

    expect(criarAnotacao).toHaveBeenCalledWith({
      pacienteId: 'p1', agendamentoId: undefined, texto: 'Dor no joelho há duas semanas.',
    });
    expect(await screen.findByText('por Dr. Ricardo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Salvar anotação' })).not.toBeInTheDocument();
  });

  it('não salva anotação vazia', async () => {
    obterPaciente.mockResolvedValue(resposta());
    renderizar();

    await userEvent.click(await screen.findByRole('button', { name: /Nova anotação/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar anotação' }));

    expect(await screen.findByText('Escreva a anotação.')).toBeInTheDocument();
    expect(criarAnotacao).not.toHaveBeenCalled();
  });

  it('vindo da agenda, abre o formulário já ligado à consulta', async () => {
    obterPaciente.mockResolvedValue(resposta());
    criarAnotacao.mockResolvedValue({});
    renderizar('/pacientes/p1?agendamento=ag1');

    expect(await screen.findByText(/pela agenda/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Nova anotação'), 'Retorno em 15 dias.');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar anotação' }));

    expect(criarAnotacao).toHaveBeenCalledWith({
      pacienteId: 'p1', agendamentoId: 'ag1', texto: 'Retorno em 15 dias.',
    });
  });

  it('mostra o erro do servidor ao salvar', async () => {
    obterPaciente.mockResolvedValue(resposta());
    criarAnotacao.mockRejectedValue(new Error('Paciente não encontrado.'));
    renderizar();

    await userEvent.click(await screen.findByRole('button', { name: /Nova anotação/ }));
    await userEvent.type(screen.getByLabelText('Nova anotação'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar anotação' }));

    expect(await screen.findByText('Paciente não encontrado.')).toBeInTheDocument();
  });

  it('só o autor vê Editar e Excluir', async () => {
    obterPaciente.mockResolvedValue(resposta({}, [{ ...ANOTACAO, autorId: 'u9', autor: 'Dra. Ana' }]));
    renderizar();

    await screen.findByText('por Dra. Ana');
    expect(screen.getByRole('button', { name: /Adicionar receita/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Editar$/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Excluir/ })).not.toBeInTheDocument();
  });

  it('o autor edita a anotação', async () => {
    obterPaciente.mockResolvedValue(resposta({}, [ANOTACAO]));
    atualizarAnotacao.mockResolvedValue({});
    renderizar();

    await userEvent.click(await screen.findByRole('button', { name: /Editar$/ }));
    const campo = screen.getByLabelText('Editar anotação');
    await userEvent.clear(campo);
    await userEvent.type(campo, 'Texto corrigido.');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(atualizarAnotacao).toHaveBeenCalledWith('a1', 'Texto corrigido.');
    await waitFor(() => expect(obterPaciente).toHaveBeenCalledTimes(2));
  });

  it('mostra "editada em" quando a anotação foi alterada', async () => {
    obterPaciente.mockResolvedValue(resposta({}, [{ ...ANOTACAO, editadaEm: '2026-12-16T10:00:00.000Z' }]));
    renderizar();
    expect(await screen.findByText(/^editada em/)).toBeInTheDocument();
  });

  it('o autor exclui a anotação depois de confirmar', async () => {
    obterPaciente.mockResolvedValue(resposta({}, [ANOTACAO]));
    removerAnotacao.mockResolvedValue({ ok: true });
    renderizar();

    await userEvent.click(await screen.findByRole('button', { name: /Excluir/ }));
    expect(removerAnotacao).not.toHaveBeenCalled();
    expect(screen.getByText(/As receitas continuam no histórico/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Sim' }));

    expect(removerAnotacao).toHaveBeenCalledWith('a1');
    await waitFor(() => expect(obterPaciente).toHaveBeenCalledTimes(2));
  });

  it('mostra as receitas ligadas dentro da anotação e abre a prévia', async () => {
    obterPaciente.mockResolvedValue(resposta({}, [{ ...ANOTACAO, receitas: [RECEITA] }]));
    renderizar();

    await userEvent.click(await screen.findByRole('button', { name: 'Ver Receita simples' }));

    expect(await screen.findByRole('button', { name: /Imprimir/ })).toBeInTheDocument();
  });
});

describe('HistoricoPaciente — receita na anotação', () => {
  it('adiciona receita já com paciente e médico da consulta e liga à anotação', async () => {
    obterPaciente.mockResolvedValue(resposta({}, [ANOTACAO]));
    criarReceita.mockResolvedValue(RECEITA);
    renderizar();

    await userEvent.click(await screen.findByRole('button', { name: /Adicionar receita/ }));

    const modal = (await screen.findByRole('heading', { name: 'Nova receita' })).closest('form');
    const dentro = within(modal);
    expect(dentro.getByText('Maria Silva')).toBeInTheDocument();
    expect(dentro.queryByRole('button', { name: 'Trocar' })).not.toBeInTheDocument();
    await waitFor(() => expect(dentro.getByLabelText('Médico')).toHaveValue('0'));
    expect(dentro.getByPlaceholderText('CRM/UF 00000')).toHaveValue('CRM/SC 111');

    await userEvent.type(dentro.getByLabelText('Medicamento 1'), 'Dipirona 500mg');
    await userEvent.type(dentro.getByLabelText('Posologia 1'), '1 cp a cada 6 horas');
    await userEvent.click(dentro.getByRole('button', { name: 'Emitir receita' }));

    expect(criarReceita).toHaveBeenCalledWith(
      expect.objectContaining({ pacienteId: 'p1', anotacaoId: 'a1', tipo: 'simples', medico: 'Dr. Ricardo' })
    );
    expect(await screen.findByRole('button', { name: /Imprimir/ })).toBeInTheDocument();
    await waitFor(() => expect(obterPaciente).toHaveBeenCalledTimes(2));
  });

  it('a recepção não vê o botão de adicionar receita', async () => {
    useAuth.mockReturnValue({ usuario: { id: 'u2', papel: 'recepcao' } });
    obterPaciente.mockResolvedValue(resposta({}, [ANOTACAO]));
    renderizar();

    await screen.findByText('Linha do tempo — interações');
    expect(screen.queryByRole('button', { name: /Adicionar receita/ })).not.toBeInTheDocument();
  });
});

const ATESTADO = {
  _id: 't1', tipo: 'afastamento', medico: 'Dr. Ricardo', crm: 'CRM/SC 111', pacienteNome: 'Maria Silva', status: 'emitido',
  diasAfastamento: 3, texto: 'Atesto que o paciente Maria Silva necessita de 3 dias de afastamento.',
  emitidoEm: '2026-12-15T15:50:00.000Z', data: '2026-12-15T12:00:00.000Z',
};

describe('HistoricoPaciente — atestados', () => {
  it('mostra o atestado ligado dentro da anotação e abre a prévia', async () => {
    obterPaciente.mockResolvedValue(resposta({}, [{ ...ANOTACAO, atestados: [ATESTADO] }]));
    renderizar();

    await userEvent.click(await screen.findByRole('button', { name: 'Ver Atestado de afastamento' }));

    expect(await screen.findByText(/necessita de 3 dias de afastamento/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Imprimir/ })).toBeInTheDocument();
  });

  it('atestado sem anotação aparece como evento da linha do tempo', async () => {
    const solto = {
      tipo: 'atestado', id: 't1', titulo: 'Atestado de afastamento', data: ATESTADO.emitidoEm,
      detalhe: ATESTADO.texto, tags: [], atestado: ATESTADO,
    };
    obterPaciente.mockResolvedValue(resposta({}, [solto]));
    renderizar();

    await userEvent.click(await screen.findByRole('button', { name: /Ver atestado/ }));

    expect(await screen.findByRole('button', { name: /Imprimir/ })).toBeInTheDocument();
  });

  it('adiciona atestado já com paciente e médico da consulta e liga à anotação', async () => {
    obterPaciente.mockResolvedValue(resposta({}, [{ ...ANOTACAO, atestados: [] }]));
    criarAtestado.mockResolvedValue(ATESTADO);
    renderizar();

    await userEvent.click(await screen.findByRole('button', { name: /Adicionar atestado/ }));

    const modal = within((await screen.findByRole('heading', { name: 'Novo atestado' })).closest('form'));
    expect(modal.getByText('Maria Silva')).toBeInTheDocument();
    expect(modal.queryByRole('button', { name: 'Trocar' })).not.toBeInTheDocument();
    await waitFor(() => expect(modal.getByLabelText('Médico')).toHaveValue('0'));

    await userEvent.type(modal.getByLabelText('Dias de afastamento'), '3');
    await userEvent.click(modal.getByRole('button', { name: 'Emitir atestado' }));

    expect(criarAtestado).toHaveBeenCalledWith(
      expect.objectContaining({ pacienteId: 'p1', anotacaoId: 'a1', tipo: 'afastamento', medico: 'Dr. Ricardo', diasAfastamento: 3 })
    );
    expect(await screen.findByRole('button', { name: /Imprimir/ })).toBeInTheDocument();
    await waitFor(() => expect(obterPaciente).toHaveBeenCalledTimes(2));
  });

  it('a recepção não vê o botão de adicionar atestado na anotação', async () => {
    useAuth.mockReturnValue({ usuario: { id: 'u2', papel: 'recepcao' } });
    obterPaciente.mockResolvedValue(resposta({}, [{ ...ANOTACAO, atestados: [] }]));
    renderizar();

    await screen.findByText('Linha do tempo — interações');
    expect(screen.queryByRole('button', { name: /Adicionar atestado/ })).not.toBeInTheDocument();
  });
});

describe('HistoricoPaciente — atendimento pela agenda', () => {
  const COM_CONSULTA = (timeline = []) => ({
    ...resposta({}, timeline),
    agendamento: { _id: 'ag1', medico: 'Dr. Ricardo', especialidade: 'Ortopedia', data: '2026-12-15T15:00:00.000Z' },
  });

  it('pede o paciente já com o id da consulta', async () => {
    obterPaciente.mockResolvedValue(COM_CONSULTA());
    renderizar('/pacientes/p1?agendamento=ag1');

    await screen.findByText(/pela agenda/);
    expect(obterPaciente).toHaveBeenCalledWith('p1', 'ag1');
  });

  it('emite atestado direto do atendimento com paciente e médico da consulta, sem anotação', async () => {
    obterPaciente.mockResolvedValue(COM_CONSULTA());
    criarAtestado.mockResolvedValue(ATESTADO);
    renderizar('/pacientes/p1?agendamento=ag1');

    await userEvent.click(await screen.findByRole('button', { name: /Emitir atestado/ }));

    const modal = within((await screen.findByRole('heading', { name: 'Novo atestado' })).closest('form'));
    expect(modal.getByText('Maria Silva')).toBeInTheDocument();
    await waitFor(() => expect(modal.getByLabelText('Médico')).toHaveValue('0'));
    expect(modal.getByPlaceholderText('CRM/UF 00000')).toHaveValue('CRM/SC 111');

    await userEvent.type(modal.getByLabelText('Dias de afastamento'), '2');
    await userEvent.click(modal.getByRole('button', { name: 'Emitir atestado' }));

    expect(criarAtestado).toHaveBeenCalledWith(
      expect.objectContaining({ pacienteId: 'p1', anotacaoId: null, medico: 'Dr. Ricardo', diasAfastamento: 2 })
    );
    expect(await screen.findByRole('button', { name: /Imprimir/ })).toBeInTheDocument();
  });

  it('liga o atestado à anotação já escrita nessa consulta', async () => {
    obterPaciente.mockResolvedValue(COM_CONSULTA([{ ...ANOTACAO, agendamentoId: 'ag1', atestados: [] }]));
    criarAtestado.mockResolvedValue(ATESTADO);
    renderizar('/pacientes/p1?agendamento=ag1');

    await userEvent.click(await screen.findByRole('button', { name: /Emitir atestado/ }));
    const modal = within((await screen.findByRole('heading', { name: 'Novo atestado' })).closest('form'));
    await waitFor(() => expect(modal.getByLabelText('Médico')).toHaveValue('0'));
    await userEvent.type(modal.getByLabelText('Dias de afastamento'), '1');
    await userEvent.click(modal.getByRole('button', { name: 'Emitir atestado' }));

    expect(criarAtestado).toHaveBeenCalledWith(expect.objectContaining({ anotacaoId: 'a1' }));
  });

  it('emite receita direto do atendimento com o médico da consulta', async () => {
    obterPaciente.mockResolvedValue(COM_CONSULTA());
    criarReceita.mockResolvedValue(RECEITA);
    renderizar('/pacientes/p1?agendamento=ag1');

    await userEvent.click(await screen.findByRole('button', { name: /Emitir receita/ }));

    const modal = within((await screen.findByRole('heading', { name: 'Nova receita' })).closest('form'));
    await waitFor(() => expect(modal.getByLabelText('Médico')).toHaveValue('0'));
    await userEvent.type(modal.getByLabelText('Medicamento 1'), 'Dipirona 500mg');
    await userEvent.type(modal.getByLabelText('Posologia 1'), '1 cp a cada 6 horas');
    await userEvent.click(modal.getByRole('button', { name: 'Emitir receita' }));

    expect(criarReceita).toHaveBeenCalledWith(
      expect.objectContaining({ pacienteId: 'p1', anotacaoId: null, medico: 'Dr. Ricardo' })
    );
  });

  it('abrindo o paciente sem passar pela agenda não mostra os botões do atendimento', async () => {
    obterPaciente.mockResolvedValue(resposta());
    renderizar();

    await screen.findByText('Linha do tempo — interações');
    expect(screen.queryByRole('button', { name: /Emitir atestado/ })).not.toBeInTheDocument();
  });
});

describe('HistoricoPaciente — resumo da consulta por IA', () => {
  const COM_CONSULTA = () => ({
    ...resposta({}),
    agendamento: { _id: 'ag1', medico: 'Dr. Ricardo', especialidade: 'Ortopedia', data: '2026-12-15T15:00:00.000Z' },
  });

  it('mostra o gravador só no atendimento pela agenda, para o gestor', async () => {
    obterPaciente.mockResolvedValue(COM_CONSULTA());
    renderizar('/pacientes/p1?agendamento=ag1');
    expect(await screen.findByRole('button', { name: 'Simular resumo da IA' })).toBeInTheDocument();
  });

  it('não mostra o gravador ao abrir o paciente fora do atendimento', async () => {
    obterPaciente.mockResolvedValue(resposta());
    renderizar();
    await screen.findByText('Linha do tempo — interações');
    expect(screen.queryByRole('button', { name: 'Simular resumo da IA' })).not.toBeInTheDocument();
  });

  it('não mostra o gravador para a recepção', async () => {
    useAuth.mockReturnValue({ usuario: { id: 'u2', nome: 'Mariana', papel: 'recepcao' } });
    obterPaciente.mockResolvedValue(COM_CONSULTA());
    renderizar('/pacientes/p1?agendamento=ag1');
    await screen.findByText('Linha do tempo — interações');
    expect(screen.queryByRole('button', { name: 'Simular resumo da IA' })).not.toBeInTheDocument();
  });

  it('coloca o resumo na anotação aberta e salva o que o médico revisou', async () => {
    obterPaciente.mockResolvedValue(COM_CONSULTA());
    criarAnotacao.mockResolvedValue({});
    renderizar('/pacientes/p1?agendamento=ag1');

    await userEvent.click(await screen.findByRole('button', { name: 'Simular resumo da IA' }));

    const campo = screen.getByLabelText('Nova anotação');
    expect(campo).toHaveValue('Queixa principal: dor no joelho.');
    expect(screen.getByText(/Resumo gerado por IA/)).toBeInTheDocument();

    await userEvent.type(campo, ' Sem febre.');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar anotação' }));

    expect(criarAnotacao).toHaveBeenCalledWith({
      pacienteId: 'p1', agendamentoId: 'ag1', texto: 'Queixa principal: dor no joelho. Sem febre.',
    });
  });

  it('reabre a anotação com o resumo depois de cancelada', async () => {
    obterPaciente.mockResolvedValue(COM_CONSULTA());
    renderizar('/pacientes/p1?agendamento=ag1');
    await screen.findByLabelText('Nova anotação');

    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByLabelText('Nova anotação')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Simular resumo da IA' }));
    expect(screen.getByLabelText('Nova anotação')).toHaveValue('Queixa principal: dor no joelho.');
  });

  it('não reaproveita o resumo numa anotação aberta depois de salvar', async () => {
    obterPaciente.mockResolvedValue(COM_CONSULTA());
    criarAnotacao.mockResolvedValue({});
    renderizar('/pacientes/p1?agendamento=ag1');

    await userEvent.click(await screen.findByRole('button', { name: 'Simular resumo da IA' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar anotação' }));
    await waitFor(() => expect(screen.queryByLabelText('Nova anotação')).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: /Nova anotação/ }));
    expect(screen.getByLabelText('Nova anotação')).toHaveValue('');
  });
});

