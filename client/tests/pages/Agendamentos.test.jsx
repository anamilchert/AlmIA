import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import Agendamentos from '../../src/pages/Agendamentos/Agendamentos';
import { listarAgendamentos, obterPacienteDoAgendamento } from '../../src/api/agendamentoApi';
import { getClinicConfig } from '../../src/api/clinicConfigApi';
import { listarPacientes } from '../../src/api/pacienteApi';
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

const futuro = new Date(2026, 11, 16, 15, 0, 0).toISOString();
const passado = new Date(2026, 11, 14, 10, 0, 0).toISOString();

const agendamentos = [
  { _id: 'ag1', nome: 'Ana Souza', especialidade: 'Ortopedia', medico: 'Dr. Ricardo', data: futuro, status: 'confirmado' },
  { _id: 'ag3', nome: 'Caio Reis', especialidade: 'Ortopedia', medico: 'Dr. Ricardo', data: passado, status: 'concluido' },
  { _id: 'ag2', nome: 'Bia Lima', especialidade: 'Ortopedia', medico: 'Dr. Ricardo', data: futuro, status: 'cancelado' },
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

afterEach(() => {
  vi.useRealTimers();
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 16, 12, 0, 0));
  listarAgendamentos.mockResolvedValue(agendamentos);
  useAuth.mockReturnValue({ usuario: { id: 'u1', papel: 'gestor' } });
  getClinicConfig.mockResolvedValue({ horarios: [] });
});

describe('Agendamentos — dia inicial', () => {
  it('abre no dia de hoje, mostrando só as consultas dele', async () => {
    renderizar();

    expect(await screen.findByText('Ana Souza')).toBeInTheDocument();
    expect(screen.queryByText('Caio Reis')).not.toBeInTheDocument();
  });

  it('clicar no dia selecionado mostra todos os dias do mês', async () => {
    renderizar();
    await screen.findByText('Ana Souza');

    await userEvent.click(screen.getByRole('button', { name: /^16/ }));

    expect(await screen.findByText('Caio Reis')).toBeInTheDocument();
  });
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

  it('mantém Atender até o fim do expediente do dia', async () => {
    vi.setSystemTime(new Date(2026, 11, 9, 15, 0, 0));
    const nomes = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    getClinicConfig.mockResolvedValue({
      horarios: nomes.map((dia) => ({ dia, ativo: true, abertura: '07:00', fechamento: '18:00' })),
    });
    listarAgendamentos.mockResolvedValue([
      { _id: 'ag9', nome: 'Gustavo Socha', especialidade: 'Ortopedia', medico: 'Dr. Ricardo', data: new Date(2026, 11, 9, 8, 0, 0).toISOString(), status: 'concluido' },
    ]);
    renderizar();

    expect(await screen.findByRole('button', { name: 'Atender Gustavo Socha' })).toBeInTheDocument();
  });

  it('esconde Atender depois do fim do expediente do dia', async () => {
    vi.setSystemTime(new Date(2026, 11, 9, 19, 0, 0));
    const nomes = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    getClinicConfig.mockResolvedValue({
      horarios: nomes.map((dia) => ({ dia, ativo: true, abertura: '07:00', fechamento: '18:00' })),
    });
    listarAgendamentos.mockResolvedValue([
      { _id: 'ag9', nome: 'Gustavo Socha', especialidade: 'Ortopedia', medico: 'Dr. Ricardo', data: new Date(2026, 11, 9, 8, 0, 0).toISOString(), status: 'concluido' },
    ]);
    renderizar();

    await screen.findByText('Gustavo Socha');
    expect(screen.queryByRole('button', { name: 'Atender Gustavo Socha' })).not.toBeInTheDocument();
  });

  it('não mostra Atender em consulta de dias anteriores', async () => {
    renderizar();
    await userEvent.click(await screen.findByRole('button', { name: /^16/ }));
    await screen.findByText('Caio Reis');
    expect(screen.queryByRole('button', { name: 'Atender Caio Reis' })).not.toBeInTheDocument();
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

describe('Agendamentos — dias bloqueados', () => {
  const bloqueios = [{ inicio: '2026-12-16', fim: '2026-12-18', motivo: 'Férias' }];

  it('marca no calendário os dias do período bloqueado', async () => {
    getClinicConfig.mockResolvedValue({ horarios: [], bloqueios });
    renderizar();
    await screen.findByText('Ana Souza');

    await vi.waitFor(() => {
      expect(screen.getByRole('button', { name: /^17/ })).toHaveClass('bloqueado');
    });
    expect(screen.getByRole('button', { name: /^16/ })).toHaveAttribute('title', 'Agenda fechada: Férias');
    expect(screen.getByRole('button', { name: /^18/ })).toHaveClass('bloqueado');
    expect(screen.getByRole('button', { name: /^19/ })).not.toHaveClass('bloqueado');
    expect(screen.getByRole('button', { name: /^15/ })).not.toHaveClass('bloqueado');
  });

  it('avisa que a agenda está fechada no dia selecionado, com o motivo', async () => {
    getClinicConfig.mockResolvedValue({ horarios: [], bloqueios });
    renderizar();

    const aviso = await screen.findByRole('status');
    expect(aviso).toHaveTextContent('Agenda fechada de 16/12/2026 a 18/12/2026');
    expect(aviso).toHaveTextContent('Férias');
  });

  it('usa "neste dia" quando o bloqueio é de um dia só', async () => {
    getClinicConfig.mockResolvedValue({
      horarios: [], bloqueios: [{ inicio: '2026-12-16', fim: '2026-12-16', motivo: '' }],
    });
    renderizar();

    expect(await screen.findByRole('status')).toHaveTextContent('Agenda fechada neste dia');
  });

  it('não mostra aviso quando o dia está liberado', async () => {
    getClinicConfig.mockResolvedValue({ horarios: [], bloqueios: [{ inicio: '2026-12-20', fim: '2026-12-22' }] });
    renderizar();
    await screen.findByText('Ana Souza');

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('o modal de novo agendamento explica que o dia está fechado', async () => {
    listarPacientes.mockResolvedValue([]);
    getClinicConfig.mockResolvedValue({ horarios: [], bloqueios });
    renderizar();
    await screen.findByText('Ana Souza');

    await userEvent.click(screen.getByRole('button', { name: /Novo agendamento/ }));

    expect(await screen.findByText('A clínica não atende nesse dia (Férias).')).toBeInTheDocument();
  });
});
