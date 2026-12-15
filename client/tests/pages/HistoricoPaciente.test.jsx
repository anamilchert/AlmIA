import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import HistoricoPaciente from '../../src/pages/HistoricoPaciente/HistoricoPaciente';
import { obterPaciente, atualizarPaciente } from '../../src/api/pacienteApi';

vi.mock('../../src/api/pacienteApi', () => ({ obterPaciente: vi.fn(), atualizarPaciente: vi.fn() }));
vi.mock('../../src/api/cepApi', () => ({ buscarCep: vi.fn() }));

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

function resposta(extra) {
  return { paciente: paciente(extra), timeline: [], stats: { consultas: 0, especialidades: 0 } };
}

function renderizar() {
  return render(
    <MemoryRouter initialEntries={['/pacientes/p1']}>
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

beforeEach(() => {
  vi.clearAllMocks();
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
