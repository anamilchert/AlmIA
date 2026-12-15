import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Receituario from '../../src/pages/Receituario/Receituario';
import { listarReceitas, criarReceita, cancelarReceita } from '../../src/api/receitaApi';
import { listarPacientes, atualizarPaciente } from '../../src/api/pacienteApi';
import { getClinicConfig } from '../../src/api/clinicConfigApi';
import { useAuth } from '../../src/context/AuthContext';

vi.mock('../../src/api/receitaApi', () => ({
  listarReceitas: vi.fn(),
  criarReceita: vi.fn(),
  cancelarReceita: vi.fn(),
}));
vi.mock('../../src/api/pacienteApi', () => ({ listarPacientes: vi.fn(), atualizarPaciente: vi.fn() }));
vi.mock('../../src/api/clinicConfigApi', () => ({ getClinicConfig: vi.fn() }));
vi.mock('../../src/context/AuthContext', () => ({ useAuth: vi.fn() }));

const item = { medicamento: 'Dipirona 500mg', posologia: '1 comprimido a cada 6 horas', quantidade: '1 caixa' };

const receitas = [
  {
    _id: '1', pacienteNome: 'Maria Silva', tipo: 'simples', medico: 'Dr. Ricardo',
    emitidaEm: '2026-12-10T12:00:00.000Z', itens: [item], status: 'emitida',
  },
  {
    _id: '2', pacienteNome: 'João Souza', tipo: 'controle_especial', medico: 'Dra. Ana', crm: 'CRM/SC 123',
    pacienteEndereco: 'Rua A, 10', emitidaEm: '2026-12-11T12:00:00.000Z', validadeAte: '2027-01-10T12:00:00.000Z',
    itens: [item], status: 'emitida',
  },
  {
    _id: '3', pacienteNome: 'Ana Lima', tipo: 'simples', medico: 'Dr. Ricardo',
    emitidaEm: '2026-12-09T12:00:00.000Z', itens: [item], status: 'cancelada',
    canceladaEm: '2026-12-09T15:00:00.000Z', motivoCancelamento: 'Erro de dose',
  },
];

const gestor = { nome: 'Mariana Reis', papel: 'gestor' };
const recepcao = { nome: 'Paula Souza', papel: 'recepcao' };

beforeEach(() => {
  vi.clearAllMocks();
  useAuth.mockReturnValue({ usuario: gestor });
  listarReceitas.mockResolvedValue(receitas);
  listarPacientes.mockResolvedValue([
    { _id: 'p1', nome: 'Maria Silva', endereco: '' },
    { _id: 'p2', nome: 'Marcos Lima', endereco: 'Rua B, 20' },
  ]);
  atualizarPaciente.mockResolvedValue({});
  getClinicConfig.mockResolvedValue({
    dadosGerais: { nomeClinica: 'Clínica São Lucas' },
    medicos: [
      { nome: 'Dr. Ricardo', especialidade: 'Ortopedia', crm: 'CRM/SC 111' },
      { nome: 'Dra. Ana', especialidade: 'Clínica geral', crm: '' },
    ],
  });
  window.print = vi.fn();
});

describe('Receituario', () => {
  it('lista as receitas com tipo e situação', async () => {
    render(<Receituario />);

    expect(await screen.findByText('Maria Silva')).toBeInTheDocument();
    expect(screen.getByText('João Souza')).toBeInTheDocument();
    expect(screen.getAllByText('Simples').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Controle especial').length).toBeGreaterThan(0);
    expect(screen.getByText('Cancelada')).toBeInTheDocument();
  });

  it('filtra por tipo de receita', async () => {
    render(<Receituario />);
    await screen.findByText('Maria Silva');

    await userEvent.click(screen.getByRole('button', { name: 'Controle especial' }));

    expect(screen.getByText('João Souza')).toBeInTheDocument();
    expect(screen.queryByText('Maria Silva')).not.toBeInTheDocument();
  });

  it('mostra a mensagem de vazio quando não há receitas', async () => {
    listarReceitas.mockResolvedValue([]);
    render(<Receituario />);
    expect(await screen.findByText('Nenhuma receita encontrada.')).toBeInTheDocument();
  });

  it('mostra o erro quando a listagem falha', async () => {
    listarReceitas.mockRejectedValue(new Error('Erro ao listar receitas'));
    render(<Receituario />);
    expect(await screen.findByText('Erro ao listar receitas')).toBeInTheDocument();
  });

  it('a recepção só visualiza: sem emitir nem cancelar', async () => {
    useAuth.mockReturnValue({ usuario: recepcao });
    render(<Receituario />);
    await screen.findByText('Maria Silva');

    expect(screen.queryByRole('button', { name: /Nova receita/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Cancelar receita de/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Visualizar receita de Maria Silva' })).toBeInTheDocument();
  });

  it('o gestor só pode cancelar receitas emitidas', async () => {
    render(<Receituario />);
    await screen.findByText('Maria Silva');

    expect(screen.getByRole('button', { name: 'Cancelar receita de Maria Silva' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancelar receita de Ana Lima' })).not.toBeInTheDocument();
  });

  it('cancela a receita com o motivo informado', async () => {
    cancelarReceita.mockResolvedValue({ ...receitas[0], status: 'cancelada' });
    render(<Receituario />);
    await screen.findByText('Maria Silva');

    await userEvent.click(screen.getByRole('button', { name: 'Cancelar receita de Maria Silva' }));
    await userEvent.type(screen.getByRole('textbox'), 'Erro de dose');
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar receita' }));

    expect(cancelarReceita).toHaveBeenCalledWith('1', 'Erro de dose');
    await waitFor(() => expect(screen.getAllByText('Cancelada')).toHaveLength(2));
  });

  it('mostra o erro do servidor quando o cancelamento falha', async () => {
    cancelarReceita.mockRejectedValue(new Error('Informe o motivo do cancelamento.'));
    render(<Receituario />);
    await screen.findByText('Maria Silva');

    await userEvent.click(screen.getByRole('button', { name: 'Cancelar receita de Maria Silva' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar receita' }));

    expect(await screen.findByText('Informe o motivo do cancelamento.')).toBeInTheDocument();
  });

  it('receita simples é impressa em uma via', async () => {
    render(<Receituario />);
    await screen.findByText('Maria Silva');

    await userEvent.click(screen.getByRole('button', { name: 'Visualizar receita de Maria Silva' }));

    expect(await screen.findByText('Receituário', { selector: 'h3' })).toBeInTheDocument();
    expect(screen.queryByText(/1ª via/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Imprimir/ }));
    expect(window.print).toHaveBeenCalled();
  });

  it('controle especial sai em duas vias com validade', async () => {
    render(<Receituario />);
    await screen.findByText('João Souza');

    await userEvent.click(screen.getByRole('button', { name: 'Visualizar receita de João Souza' }));

    expect(await screen.findByText('1ª via — Retida na farmácia')).toBeInTheDocument();
    expect(screen.getByText('2ª via — Paciente')).toBeInTheDocument();
    expect(screen.getAllByText(/válida até/)).toHaveLength(2);
  });

  it('receita cancelada mostra o motivo e não pode ser impressa', async () => {
    render(<Receituario />);
    await screen.findByText('Ana Lima');

    await userEvent.click(screen.getByRole('button', { name: 'Visualizar receita de Ana Lima' }));

    expect(await screen.findByText(/Motivo: Erro de dose/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Imprimir/ })).toBeDisabled();
  });

  it('emite uma receita simples e abre a prévia', async () => {
    const nova = { ...receitas[0], _id: '9', pacienteNome: 'Maria Silva' };
    criarReceita.mockResolvedValue(nova);
    render(<Receituario />);
    await screen.findByText('João Souza');

    await userEvent.click(screen.getByRole('button', { name: /Nova receita/ }));
    await userEvent.type(screen.getByPlaceholderText('Buscar paciente...'), 'Mar');
    await userEvent.click(await screen.findByRole('button', { name: 'Maria Silva' }));
    await userEvent.selectOptions(screen.getByRole('combobox'), 'Dr. Ricardo — Ortopedia');
    await userEvent.type(screen.getByLabelText('Medicamento 1'), 'Dipirona 500mg');
    await userEvent.type(screen.getByLabelText('Posologia 1'), '1 comprimido a cada 6 horas');
    await userEvent.click(screen.getByRole('button', { name: 'Emitir receita' }));

    expect(criarReceita).toHaveBeenCalledWith(
      expect.objectContaining({
        pacienteId: 'p1',
        tipo: 'simples',
        medico: 'Dr. Ricardo',
        crm: 'CRM/SC 111',
        pacienteEndereco: '',
        itens: [{ medicamento: 'Dipirona 500mg', posologia: '1 comprimido a cada 6 horas', quantidade: '' }],
      })
    );
    expect(await screen.findByRole('button', { name: /Imprimir/ })).toBeInTheDocument();
  });

  it('exige escolher o paciente antes de emitir', async () => {
    render(<Receituario />);
    await screen.findByText('João Souza');

    await userEvent.click(screen.getByRole('button', { name: /Nova receita/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Emitir receita' }));

    expect(await screen.findByText('Escolha o paciente.')).toBeInTheDocument();
    expect(criarReceita).not.toHaveBeenCalled();
  });

  it('exige escolher o médico antes de emitir', async () => {
    render(<Receituario />);
    await screen.findByText('João Souza');

    await userEvent.click(screen.getByRole('button', { name: /Nova receita/ }));
    await userEvent.type(screen.getByPlaceholderText('Buscar paciente...'), 'Mar');
    await userEvent.click(await screen.findByRole('button', { name: 'Maria Silva' }));
    await userEvent.click(screen.getByRole('button', { name: 'Emitir receita' }));

    expect(await screen.findByText('Escolha o médico.')).toBeInTheDocument();
    expect(criarReceita).not.toHaveBeenCalled();
  });

  it('preenche o CRM ao escolher o médico e deixa digitar quando não há CRM cadastrado', async () => {
    render(<Receituario />);
    await screen.findByText('João Souza');

    await userEvent.click(screen.getByRole('button', { name: /Nova receita/ }));
    const combo = screen.getByRole('combobox');

    await userEvent.selectOptions(combo, 'Dr. Ricardo — Ortopedia');
    expect(screen.getByPlaceholderText('CRM/UF 00000')).toHaveValue('CRM/SC 111');

    await userEvent.selectOptions(combo, 'Dra. Ana — Clínica geral');
    expect(screen.getByPlaceholderText('CRM/UF 00000')).toHaveValue('');
    expect(screen.getByText('Sem CRM no cadastro do médico. Digite aqui.')).toBeInTheDocument();
  });

  it('puxa o endereço cadastrado do paciente', async () => {
    render(<Receituario />);
    await screen.findByText('João Souza');

    await userEvent.click(screen.getByRole('button', { name: /Nova receita/ }));
    await userEvent.type(screen.getByPlaceholderText('Buscar paciente...'), 'Marc');
    await userEvent.click(await screen.findByRole('button', { name: 'Marcos Lima' }));

    expect(screen.getByLabelText('Endereço do paciente')).toHaveValue('Rua B, 20');
  });

  it('paciente sem endereço: digita na hora e salva no cadastro', async () => {
    criarReceita.mockResolvedValue({ ...receitas[0], _id: '10' });
    render(<Receituario />);
    await screen.findByText('João Souza');

    await userEvent.click(screen.getByRole('button', { name: /Nova receita/ }));
    await userEvent.type(screen.getByPlaceholderText('Buscar paciente...'), 'Mar');
    await userEvent.click(await screen.findByRole('button', { name: 'Maria Silva' }));

    expect(screen.getByLabelText('Endereço do paciente')).toHaveValue('');
    expect(screen.getByText('Este paciente não tem endereço cadastrado. Digite aqui.')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Endereço do paciente'), 'Rua C, 30');
    expect(screen.getByLabelText('Salvar este endereço no cadastro do paciente')).toBeChecked();

    await userEvent.selectOptions(screen.getByRole('combobox'), 'Dr. Ricardo — Ortopedia');
    await userEvent.type(screen.getByLabelText('Medicamento 1'), 'Dipirona 500mg');
    await userEvent.type(screen.getByLabelText('Posologia 1'), '1 comprimido a cada 6 horas');
    await userEvent.click(screen.getByRole('button', { name: 'Emitir receita' }));

    expect(criarReceita).toHaveBeenCalledWith(expect.objectContaining({ pacienteEndereco: 'Rua C, 30' }));
    await waitFor(() => expect(atualizarPaciente).toHaveBeenCalledWith('p1', { endereco: 'Rua C, 30' }));
  });

  it('não altera o cadastro quando o endereço salvo é mantido', async () => {
    criarReceita.mockResolvedValue({ ...receitas[0], _id: '11' });
    render(<Receituario />);
    await screen.findByText('João Souza');

    await userEvent.click(screen.getByRole('button', { name: /Nova receita/ }));
    await userEvent.type(screen.getByPlaceholderText('Buscar paciente...'), 'Marc');
    await userEvent.click(await screen.findByRole('button', { name: 'Marcos Lima' }));
    await userEvent.selectOptions(screen.getByRole('combobox'), 'Dr. Ricardo — Ortopedia');
    await userEvent.type(screen.getByLabelText('Medicamento 1'), 'Dipirona 500mg');
    await userEvent.type(screen.getByLabelText('Posologia 1'), '1 comprimido a cada 6 horas');
    await userEvent.click(screen.getByRole('button', { name: 'Emitir receita' }));

    expect(criarReceita).toHaveBeenCalledWith(expect.objectContaining({ pacienteEndereco: 'Rua B, 20' }));
    expect(atualizarPaciente).not.toHaveBeenCalled();
  });

  it('controle especial avisa que o endereço é obrigatório e envia o endereço', async () => {
    criarReceita.mockRejectedValue(new Error('O CRM do médico é obrigatório na receita de controle especial.'));
    render(<Receituario />);
    await screen.findByText('João Souza');

    await userEvent.click(screen.getByRole('button', { name: /Nova receita/ }));
    expect(screen.getByText('Endereço do paciente')).toBeInTheDocument();

    const modal = screen.getByRole('heading', { name: 'Nova receita' }).closest('form');
    await userEvent.click(within(modal).getByRole('button', { name: 'Controle especial' }));
    expect(screen.getByText('Endereço do paciente (obrigatório)')).toBeInTheDocument();

    await userEvent.type(screen.getByPlaceholderText('Buscar paciente...'), 'Mar');
    await userEvent.click(await screen.findByRole('button', { name: 'Maria Silva' }));
    await userEvent.type(screen.getByLabelText('Endereço do paciente (obrigatório)'), 'Rua A, 10');
    await userEvent.selectOptions(screen.getByRole('combobox'), 'Dr. Ricardo — Ortopedia');
    await userEvent.click(screen.getByRole('button', { name: 'Emitir receita' }));

    expect(criarReceita).toHaveBeenCalledWith(
      expect.objectContaining({ tipo: 'controle_especial', pacienteEndereco: 'Rua A, 10' })
    );
    expect(
      await screen.findByText('O CRM do médico é obrigatório na receita de controle especial.')
    ).toBeInTheDocument();
  });
});
