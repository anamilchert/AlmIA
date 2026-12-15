import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import Agendamentos from '../../src/pages/Agendamentos/Agendamentos';
import { listarAgendamentos, obterPacienteDoAgendamento } from '../../src/api/agendamentoApi';
import { useAuth } from '../../src/context/AuthContext';

vi.mock('../../src/api/agendamentoApi', () => ({
  listarAgendamentos: vi.fn(),
  criarAgendamento: vi.fn(),
  atualizarStatus: vi.fn(),
  removerAgendamento: vi.fn(),
  obterPacienteDoAgendamento: vi.fn(),
}));
vi.mock('../../src/api/pacienteApi', () => ({ listarPacientes: vi.fn(), criarPaciente: vi.fn() }));
vi.mock('../../src/api/clinicConfigApi', () => ({ getClinicConfig: vi.fn() }));
vi.mock('../../src/context/AuthContext', () => ({ useAuth: vi.fn() }));

const agora = new Date().toISOString();

const agendamentos = [
  { _id: 'ag1', nome: 'Ana Souza', especialidade: 'Ortopedia', medico: 'Dr. Ricardo', data: agora, status: 'confirmado' },
  { _id: 'ag2', nome: 'Bia Lima', especialidade: 'Ortopedia', medico: 'Dr. Ricardo', data: agora, status: 'cancelado' },
];

function Local() {
  const local = useLocation();
  return <div>{`Paciente aberto: ${local.pathname}${local.search}`}</div>;
}

function renderizar() {
  return render(
    <MemoryRouter initialEntries={['/agendamentos']}>
      <Routes>
        <Route path="/agendamentos" element={<Agendamentos />} />
        <Route path="/pacientes/:id" element={<Local />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  listarAgendamentos.mockResolvedValue(agendamentos);
  useAuth.mockReturnValue({ usuario: { id: 'u1', papel: 'gestor' } });
});

describe('Agendamentos — atender', () => {
  it('o botão Atender abre o paciente ligado à consulta', async () => {
    obterPacienteDoAgendamento.mockResolvedValue({ pacienteId: 'p1' });
    renderizar();

    await userEvent.click(await screen.findByRole('button', { name: 'Atender Ana Souza' }));

    expect(obterPacienteDoAgendamento).toHaveBeenCalledWith('ag1');
    expect(await screen.findByText('Paciente aberto: /pacientes/p1?agendamento=ag1')).toBeInTheDocument();
  });

  it('não mostra Atender em consulta cancelada', async () => {
    renderizar();
    await screen.findByText('Bia Lima');
    expect(screen.queryByRole('button', { name: 'Atender Bia Lima' })).not.toBeInTheDocument();
  });

  it('a recepção não vê o botão Atender', async () => {
    useAuth.mockReturnValue({ usuario: { id: 'u2', papel: 'recepcao' } });
    renderizar();
    await screen.findByText('Ana Souza');
    expect(screen.queryByRole('button', { name: /Atender/ })).not.toBeInTheDocument();
  });

  it('mostra o erro e continua na agenda quando não abre o paciente', async () => {
    obterPacienteDoAgendamento.mockRejectedValue(new Error('Erro ao abrir o paciente'));
    renderizar();

    await userEvent.click(await screen.findByRole('button', { name: 'Atender Ana Souza' }));

    expect(await screen.findByText('Erro ao abrir o paciente')).toBeInTheDocument();
    expect(screen.queryByText(/Paciente aberto/)).not.toBeInTheDocument();
  });
});
