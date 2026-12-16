import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import Agendamentos from '../../src/pages/Agendamentos/Agendamentos';
import { listarAgendamentos, obterPacienteDoAgendamento } from '../../src/api/agendamentoApi';
import { getClinicConfig } from '../../src/api/clinicConfigApi';
import { listarPacientes } from '../../src/api/pacienteApi';
import { listarBloqueios, criarBloqueio, removerBloqueio } from '../../src/api/bloqueioApi';
import { useAuth } from '../../src/context/AuthContext';

vi.mock('../../src/api/agendamentoApi', () => ({
  listarAgendamentos: vi.fn(),
  criarAgendamento: vi.fn(),
  atualizarStatus: vi.fn(),
  removerAgendamento: vi.fn(),
  obterPacienteDoAgendamento: vi.fn(),
}));
vi.mock('../../src/api/pacienteApi', () => ({ listarPacientes: vi.fn(), criarPaciente: vi.fn() }));
vi.mock('../../src/api/bloqueioApi', () => ({
  listarBloqueios: vi.fn(),
  criarBloqueio: vi.fn(),
  removerBloqueio: vi.fn(),
}));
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
  listarBloqueios.mockResolvedValue([]);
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

const diaTodo = { _id: 'b1', inicio: '2026-12-16', fim: '2026-12-18', horaInicio: '', horaFim: '', motivo: 'Férias' };
const tarde = { _id: 'b2', inicio: '2026-12-16', fim: '2026-12-16', horaInicio: '13:00', horaFim: '18:00', motivo: 'Cirurgia' };

describe('Agendamentos — agenda trancada', () => {
  it('marca no calendário os dias do período trancado, com cadeado', async () => {
    listarBloqueios.mockResolvedValue([diaTodo]);
    renderizar();
    await screen.findByText('Ana Souza');

    await vi.waitFor(() => {
      expect(screen.getByRole('button', { name: /^17/ })).toHaveClass('bloqueado');
    });
    expect(screen.getByRole('button', { name: /^16/ })).toHaveAttribute('title', 'Agenda trancada: Férias');
    expect(screen.getByRole('button', { name: /^18/ })).toHaveClass('bloqueado');
    expect(screen.getByRole('button', { name: /^19/ })).not.toHaveClass('bloqueado');
    expect(screen.getByRole('button', { name: /^15/ })).not.toHaveClass('bloqueado');
  });

  it('marca como parcial o dia com só um horário bloqueado', async () => {
    listarBloqueios.mockResolvedValue([tarde]);
    renderizar();
    await screen.findByText('Ana Souza');

    await vi.waitFor(() => {
      expect(screen.getByRole('button', { name: /^16/ })).toHaveClass('parcial');
    });
    expect(screen.getByRole('button', { name: /^16/ })).not.toHaveClass('bloqueado');
  });

  it('mostra o aviso de agenda trancada no dia selecionado, com o motivo', async () => {
    listarBloqueios.mockResolvedValue([diaTodo]);
    renderizar();

    const aviso = await screen.findByRole('status');
    expect(aviso).toHaveTextContent('Agenda trancada de 16/12/2026 a 18/12/2026');
    expect(aviso).toHaveTextContent('Férias');
    expect(aviso).toHaveClass('trancada');
  });

  it('usa "neste dia" quando o bloqueio é de um dia só e tranca a lista', async () => {
    listarBloqueios.mockResolvedValue([{ ...diaTodo, fim: '2026-12-16', motivo: '' }]);
    renderizar();

    expect(await screen.findByRole('status')).toHaveTextContent('Agenda trancada neste dia');
    expect(document.querySelector('.agenda-lista')).toHaveClass('travada');
  });

  it('não mostra "Nenhum agendamento" num dia trancado vazio', async () => {
    listarAgendamentos.mockResolvedValue([]);
    listarBloqueios.mockResolvedValue([diaTodo]);
    renderizar();

    await screen.findByRole('status');
    expect(screen.queryByText('Nenhum agendamento encontrado.')).not.toBeInTheDocument();
  });

  it('mostra o horário bloqueado sem trancar o dia', async () => {
    listarBloqueios.mockResolvedValue([tarde]);
    renderizar();

    const aviso = await screen.findByRole('status');
    expect(aviso).toHaveTextContent('Horário bloqueado das 13:00 às 18:00');
    expect(aviso).toHaveTextContent('Cirurgia');
    expect(aviso).not.toHaveClass('trancada');
    expect(document.querySelector('.agenda-lista')).not.toHaveClass('travada');
  });

  it('não mostra aviso quando o dia está liberado', async () => {
    listarBloqueios.mockResolvedValue([{ ...diaTodo, inicio: '2026-12-20', fim: '2026-12-22' }]);
    renderizar();
    await screen.findByText('Ana Souza');

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('destravar remove o bloqueio e libera o dia', async () => {
    listarBloqueios.mockResolvedValue([diaTodo]);
    removerBloqueio.mockResolvedValue({ ok: true });
    renderizar();
    await screen.findByRole('status');

    await userEvent.click(screen.getByRole('button', { name: /Liberar bloqueio de 16\/12\/2026 a 18\/12\/2026/ }));

    expect(removerBloqueio).toHaveBeenCalledWith('b1');
    await vi.waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
  });

  it('mostra o erro e mantém o bloqueio quando não consegue destravar', async () => {
    listarBloqueios.mockResolvedValue([diaTodo]);
    removerBloqueio.mockRejectedValue(new Error('Erro ao liberar a agenda'));
    renderizar();
    await screen.findByRole('status');

    await userEvent.click(screen.getByRole('button', { name: /Liberar bloqueio/ }));

    expect(await screen.findByText('Erro ao liberar a agenda')).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('segue funcionando quando não consegue carregar os bloqueios', async () => {
    listarBloqueios.mockRejectedValue(new Error('fora do ar'));
    renderizar();

    expect(await screen.findByText('Ana Souza')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});

describe('Agendamentos — bloquear agenda', () => {
  async function abrirModal() {
    renderizar();
    await screen.findByText('Ana Souza');
    await userEvent.click(screen.getByRole('button', { name: /Bloquear agenda/ }));
    return screen.findByRole('heading', { name: 'Bloquear agenda' });
  }

  it('abre com o dia selecionado e bloqueia o dia inteiro', async () => {
    criarBloqueio.mockResolvedValue({ _id: 'n1', inicio: '2026-12-16', fim: '2026-12-16', horaInicio: '', horaFim: '', motivo: 'Feriado' });
    await abrirModal();

    expect(screen.getByLabelText('Dia')).toHaveValue('2026-12-16');
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Feriado' } });
    await userEvent.click(screen.getByRole('button', { name: /^Bloquear$/ }));

    expect(criarBloqueio).toHaveBeenCalledWith({
      inicio: '2026-12-16', fim: '2026-12-16', horaInicio: '', horaFim: '', motivo: 'Feriado',
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Agenda trancada neste dia');
    expect(screen.queryByRole('heading', { name: 'Bloquear agenda' })).not.toBeInTheDocument();
  });

  it('bloqueia só o período da tarde', async () => {
    criarBloqueio.mockResolvedValue({ _id: 'n2', inicio: '2026-12-16', fim: '2026-12-16', horaInicio: '13:00', horaFim: '18:00', motivo: '' });
    await abrirModal();

    await userEvent.click(screen.getByLabelText('Só um horário'));
    await userEvent.click(screen.getByRole('button', { name: 'Tarde' }));
    await userEvent.click(screen.getByRole('button', { name: /^Bloquear$/ }));

    expect(criarBloqueio).toHaveBeenCalledWith({
      inicio: '2026-12-16', fim: '2026-12-16', horaInicio: '13:00', horaFim: '18:00', motivo: '',
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Horário bloqueado das 13:00 às 18:00');
  });

  it('o botão Manhã preenche o período da manhã', async () => {
    await abrirModal();

    await userEvent.click(screen.getByLabelText('Só um horário'));
    await userEvent.click(screen.getByRole('button', { name: 'Manhã' }));

    expect(screen.getByLabelText('Horário inicial')).toHaveValue('07:00');
    expect(screen.getByLabelText('Horário final')).toHaveValue('12:00');
  });

  it('bloqueia vários dias, como nas férias', async () => {
    criarBloqueio.mockResolvedValue({ _id: 'n3', inicio: '2026-12-20', fim: '2027-01-05', horaInicio: '', horaFim: '', motivo: 'Férias' });
    await abrirModal();

    await userEvent.click(screen.getByLabelText(/Vários dias/));
    fireEvent.change(screen.getByLabelText('Primeiro dia'), { target: { value: '2026-12-20' } });
    fireEvent.change(screen.getByLabelText('Último dia'), { target: { value: '2027-01-05' } });
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Férias' } });
    await userEvent.click(screen.getByRole('button', { name: /^Bloquear$/ }));

    expect(criarBloqueio).toHaveBeenCalledWith({
      inicio: '2026-12-20', fim: '2027-01-05', horaInicio: '', horaFim: '', motivo: 'Férias',
    });
  });

  it('sem último dia bloqueia só o primeiro', async () => {
    criarBloqueio.mockResolvedValue({ _id: 'n4', inicio: '2026-12-24', fim: '2026-12-24', horaInicio: '', horaFim: '', motivo: '' });
    await abrirModal();

    await userEvent.click(screen.getByLabelText(/Vários dias/));
    fireEvent.change(screen.getByLabelText('Primeiro dia'), { target: { value: '2026-12-24' } });
    await userEvent.click(screen.getByRole('button', { name: /^Bloquear$/ }));

    expect(criarBloqueio.mock.calls[0][0]).toMatchObject({ inicio: '2026-12-24', fim: '2026-12-24' });
  });

  it('recusa horário final antes do inicial', async () => {
    await abrirModal();

    await userEvent.click(screen.getByLabelText('Só um horário'));
    fireEvent.change(screen.getByLabelText('Horário inicial'), { target: { value: '18:00' } });
    fireEvent.change(screen.getByLabelText('Horário final'), { target: { value: '13:00' } });
    await userEvent.click(screen.getByRole('button', { name: /^Bloquear$/ }));

    expect(screen.getByText('O horário final precisa ser depois do inicial.')).toBeInTheDocument();
    expect(criarBloqueio).not.toHaveBeenCalled();
  });

  it('recusa data final antes da inicial', async () => {
    await abrirModal();

    await userEvent.click(screen.getByLabelText(/Vários dias/));
    fireEvent.change(screen.getByLabelText('Primeiro dia'), { target: { value: '2026-12-30' } });
    fireEvent.change(screen.getByLabelText('Último dia'), { target: { value: '2026-12-20' } });
    await userEvent.click(screen.getByRole('button', { name: /^Bloquear$/ }));

    expect(screen.getByText('A data final não pode ser antes da inicial.')).toBeInTheDocument();
    expect(criarBloqueio).not.toHaveBeenCalled();
  });

  it('exige o dia', async () => {
    await abrirModal();

    fireEvent.change(screen.getByLabelText('Dia'), { target: { value: '' } });
    await userEvent.click(screen.getByRole('button', { name: /^Bloquear$/ }));

    expect(screen.getByText('Escolha o dia.')).toBeInTheDocument();
    expect(criarBloqueio).not.toHaveBeenCalled();
  });

  it('mostra o erro do servidor e continua aberto', async () => {
    criarBloqueio.mockRejectedValue(new Error('Não dá para bloquear dias que já passaram.'));
    await abrirModal();

    await userEvent.click(screen.getByRole('button', { name: /^Bloquear$/ }));

    expect(await screen.findByText('Não dá para bloquear dias que já passaram.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Bloquear agenda' })).toBeInTheDocument();
  });

  it('cancelar fecha sem bloquear nada', async () => {
    await abrirModal();

    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('heading', { name: 'Bloquear agenda' })).not.toBeInTheDocument();
    expect(criarBloqueio).not.toHaveBeenCalled();
  });
});

describe('Agendamentos — novo agendamento em dia bloqueado', () => {
  beforeEach(() => listarPacientes.mockResolvedValue([]));

  it('explica que o dia inteiro está trancado e não oferece horários', async () => {
    listarBloqueios.mockResolvedValue([diaTodo]);
    getClinicConfig.mockResolvedValue({
      horarios: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'].map((dia) => ({ dia, ativo: true, abertura: '08:00', fechamento: '10:00' })),
    });
    renderizar();
    await screen.findByRole('status');

    await userEvent.click(screen.getByRole('button', { name: /Novo agendamento/ }));

    expect(await screen.findByText('A clínica não atende nesse dia (Férias).')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '08:00' })).not.toBeInTheDocument();
  });

  it('desabilita só os horários dentro do bloqueio parcial', async () => {
    listarBloqueios.mockResolvedValue([{ ...tarde, inicio: '2026-12-17', fim: '2026-12-17', horaInicio: '09:00', horaFim: '10:00' }]);
    getClinicConfig.mockResolvedValue({
      horarios: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'].map((dia) => ({ dia, ativo: true, abertura: '08:00', fechamento: '11:00' })),
    });
    renderizar();
    await screen.findByText('Ana Souza');
    await vi.waitFor(() => {
      expect(screen.getByRole('button', { name: /^17/ })).toHaveClass('parcial');
    });

    await userEvent.click(screen.getByRole('button', { name: /Novo agendamento/ }));
    fireEvent.change(await screen.findByLabelText('Data'), { target: { value: '2026-12-17' } });

    expect(await screen.findByRole('button', { name: '09:00' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '09:30' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '10:00' })).toBeEnabled();
    expect(screen.getByText('A agenda está bloqueada das 09:00 às 10:00 (Cirurgia).')).toBeInTheDocument();
  });
});
