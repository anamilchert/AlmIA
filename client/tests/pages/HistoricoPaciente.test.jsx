import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import HistoricoPaciente from '../../src/pages/HistoricoPaciente/HistoricoPaciente';
import { obterPaciente, atualizarPaciente } from '../../src/api/pacienteApi';

vi.mock('../../src/api/pacienteApi', () => ({ obterPaciente: vi.fn(), atualizarPaciente: vi.fn() }));
vi.mock('../../src/api/cepApi', () => ({ buscarCep: vi.fn() }));

const ENDERECO = {
  cep: '89201-100', rua: 'Rua A', numero: '10', complemento: '', bairro: 'Centro', cidade: 'Joinville', estado: 'SC',
};

function dadosPaciente(extra = {}) {
  return {
    paciente: {
      _id: 'p1',
      nome: 'Maria Silva',
      telefone: '5547999999999',
      dataCadastro: '2026-01-10T12:00:00.000Z',
      consultas: [],
      ...extra,
    },
    timeline: [],
    stats: { consultas: 0, especialidades: 0 },
  };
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

beforeEach(() => {
  vi.clearAllMocks();
});

describe('HistoricoPaciente — endereço', () => {
  it('mostra "Não cadastrado" quando o paciente não tem endereço', async () => {
    obterPaciente.mockResolvedValue(dadosPaciente());
    renderizar();

    expect(await screen.findByText('Não cadastrado')).toBeInTheDocument();
  });

  it('mostra o endereço cadastrado em uma linha', async () => {
    obterPaciente.mockResolvedValue(dadosPaciente({ endereco: ENDERECO, cidade: 'Joinville' }));
    renderizar();

    expect(await screen.findByText('Rua A, 10 — Centro — Joinville/SC — CEP 89201-100')).toBeInTheDocument();
  });

  it('edita e salva o endereço pelo perfil', async () => {
    obterPaciente.mockResolvedValue(dadosPaciente());
    atualizarPaciente.mockResolvedValue({ endereco: { ...ENDERECO, rua: 'Rua Nova' }, cidade: 'Joinville' });
    renderizar();

    await userEvent.click(await screen.findByRole('button', { name: 'Editar endereço' }));
    await userEvent.type(screen.getByLabelText('Rua'), 'Rua Nova');
    await userEvent.type(screen.getByLabelText('Número'), '10');
    await userEvent.type(screen.getByLabelText('Cidade'), 'Joinville');
    await userEvent.selectOptions(screen.getByLabelText('Estado'), 'SC');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar endereço' }));

    expect(atualizarPaciente).toHaveBeenCalledWith(
      'p1',
      { endereco: expect.objectContaining({ rua: 'Rua Nova', numero: '10', cidade: 'Joinville', estado: 'SC' }) }
    );
    expect(await screen.findByText(/Rua Nova, 10/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Salvar endereço' })).not.toBeInTheDocument();
  });

  it('cancelar a edição não salva nada', async () => {
    obterPaciente.mockResolvedValue(dadosPaciente());
    renderizar();

    await userEvent.click(await screen.findByRole('button', { name: 'Editar endereço' }));
    await userEvent.type(screen.getByLabelText('Rua'), 'Rua Nova');
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(atualizarPaciente).not.toHaveBeenCalled();
    expect(screen.getByText('Não cadastrado')).toBeInTheDocument();
  });

  it('mostra o erro quando salvar falha e mantém a edição aberta', async () => {
    obterPaciente.mockResolvedValue(dadosPaciente());
    atualizarPaciente.mockRejectedValue(new Error('Erro ao atualizar paciente'));
    renderizar();

    await userEvent.click(await screen.findByRole('button', { name: 'Editar endereço' }));
    await userEvent.type(screen.getByLabelText('Rua'), 'Rua Nova');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar endereço' }));

    await waitFor(() => expect(screen.getByText('Erro ao atualizar paciente')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Salvar endereço' })).toBeInTheDocument();
  });
});
