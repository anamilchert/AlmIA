import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Receituario from '../../src/pages/Receituario/Receituario';
import { listarReceitas, criarReceita, cancelarReceita } from '../../src/api/receitaApi';
import { listarPacientes, atualizarPaciente } from '../../src/api/pacienteApi';
import { getClinicConfig } from '../../src/api/clinicConfigApi';
import { buscarCep } from '../../src/api/cepApi';
import { useAuth } from '../../src/context/AuthContext';

vi.mock('../../src/api/receitaApi', () => ({
  listarReceitas: vi.fn(),
  criarReceita: vi.fn(),
  cancelarReceita: vi.fn(),
}));
vi.mock('../../src/api/pacienteApi', () => ({ listarPacientes: vi.fn(), atualizarPaciente: vi.fn() }));
vi.mock('../../src/api/clinicConfigApi', () => ({ getClinicConfig: vi.fn() }));
vi.mock('../../src/api/cepApi', () => ({ buscarCep: vi.fn() }));
vi.mock('../../src/context/AuthContext', () => ({ useAuth: vi.fn() }));

const ENDERECO_B = {
  cep: '89010-000', rua: 'Rua B', numero: '20', complemento: 'ap 3', bairro: 'Atiradores', cidade: 'Joinville', estado: 'SC',
};

const item = { medicamento: 'Dipirona 500mg', posologia: '1 comprimido a cada 6 horas', quantidade: '1 caixa' };

const receitas = [
  {
    _id: '1', pacienteNome: 'Maria Silva', tipo: 'simples', medico: 'Dr. Ricardo',
    emitidaEm: '2026-12-10T12:00:00.000Z', itens: [item], status: 'emitida',
  },
  {
    _id: '2', pacienteNome: 'João Souza', tipo: 'controle_especial', medico: 'Dra. Ana', crm: 'CRM/SC 123',
    pacienteEndereco: {
      cep: '89201-100', rua: 'Rua A', numero: '10', complemento: '', bairro: 'Centro', cidade: 'Joinville', estado: 'SC',
    },
    emitidaEm: '2026-12-11T12:00:00.000Z', validadeAte: '2027-01-10T12:00:00.000Z',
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
    { _id: 'p1', nome: 'Maria Silva' },
    { _id: 'p2', nome: 'Marcos Lima', endereco: ENDERECO_B },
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
    expect(screen.getAllByText('Rua A, 10 — Centro — Joinville/SC — CEP 89201-100').length).toBeGreaterThan(0);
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
    await userEvent.selectOptions(screen.getByLabelText('Médico'), 'Dr. Ricardo — Ortopedia');
    await userEvent.type(screen.getByLabelText('Medicamento 1'), 'Dipirona 500mg');
    await userEvent.type(screen.getByLabelText('Posologia 1'), '1 comprimido a cada 6 horas');
    await userEvent.click(screen.getByRole('button', { name: 'Emitir receita' }));

    expect(criarReceita).toHaveBeenCalledWith(
      expect.objectContaining({
        pacienteId: 'p1',
        tipo: 'simples',
        medico: 'Dr. Ricardo',
        crm: 'CRM/SC 111',
        pacienteEndereco: expect.objectContaining({ rua: '', cidade: '' }),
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
    const combo = screen.getByLabelText('Médico');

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

    expect(screen.getByLabelText('CEP')).toHaveValue('89010-000');
    expect(screen.getByLabelText('Rua')).toHaveValue('Rua B');
    expect(screen.getByLabelText('Número')).toHaveValue('20');
    expect(screen.getByLabelText('Bairro')).toHaveValue('Atiradores');
    expect(screen.getByLabelText('Cidade')).toHaveValue('Joinville');
    expect(screen.getByLabelText('Estado')).toHaveValue('SC');
  });

  it('paciente sem endereço: busca pelo CEP, completa o número e salva no cadastro', async () => {
    buscarCep.mockResolvedValue({ rua: 'Rua C', bairro: 'Centro', cidade: 'Joinville', estado: 'SC' });
    criarReceita.mockResolvedValue({ ...receitas[0], _id: '10' });
    render(<Receituario />);
    await screen.findByText('João Souza');

    await userEvent.click(screen.getByRole('button', { name: /Nova receita/ }));
    await userEvent.type(screen.getByPlaceholderText('Buscar paciente...'), 'Mar');
    await userEvent.click(await screen.findByRole('button', { name: 'Maria Silva' }));

    expect(screen.getByLabelText('Rua')).toHaveValue('');
    expect(screen.getByText(/não tem endereço cadastrado/)).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('CEP'), '89201100');
    await waitFor(() => expect(screen.getByLabelText('Rua')).toHaveValue('Rua C'));
    expect(buscarCep).toHaveBeenCalledWith('89201-100');
    expect(screen.getByLabelText('Bairro')).toHaveValue('Centro');
    expect(screen.getByLabelText('Estado')).toHaveValue('SC');

    await userEvent.type(screen.getByLabelText('Número'), '30');
    expect(screen.getByLabelText('Salvar este endereço no cadastro do paciente')).toBeChecked();

    await userEvent.selectOptions(screen.getByLabelText('Médico'), 'Dr. Ricardo — Ortopedia');
    await userEvent.type(screen.getByLabelText('Medicamento 1'), 'Dipirona 500mg');
    await userEvent.type(screen.getByLabelText('Posologia 1'), '1 comprimido a cada 6 horas');
    await userEvent.click(screen.getByRole('button', { name: 'Emitir receita' }));

    const esperado = expect.objectContaining({
      cep: '89201-100', rua: 'Rua C', numero: '30', bairro: 'Centro', cidade: 'Joinville', estado: 'SC',
    });
    expect(criarReceita).toHaveBeenCalledWith(expect.objectContaining({ pacienteEndereco: esperado }));
    await waitFor(() => expect(atualizarPaciente).toHaveBeenCalledWith('p1', { endereco: esperado }));
  });

  it('não altera o cadastro quando o endereço salvo é mantido', async () => {
    criarReceita.mockResolvedValue({ ...receitas[0], _id: '11' });
    render(<Receituario />);
    await screen.findByText('João Souza');

    await userEvent.click(screen.getByRole('button', { name: /Nova receita/ }));
    await userEvent.type(screen.getByPlaceholderText('Buscar paciente...'), 'Marc');
    await userEvent.click(await screen.findByRole('button', { name: 'Marcos Lima' }));
    await userEvent.selectOptions(screen.getByLabelText('Médico'), 'Dr. Ricardo — Ortopedia');
    await userEvent.type(screen.getByLabelText('Medicamento 1'), 'Dipirona 500mg');
    await userEvent.type(screen.getByLabelText('Posologia 1'), '1 comprimido a cada 6 horas');
    await userEvent.click(screen.getByRole('button', { name: 'Emitir receita' }));

    expect(criarReceita).toHaveBeenCalledWith(
      expect.objectContaining({ pacienteEndereco: expect.objectContaining({ rua: 'Rua B', numero: '20' }) })
    );
    expect(atualizarPaciente).not.toHaveBeenCalled();
  });

  it('controle especial não emite com endereço incompleto', async () => {
    render(<Receituario />);
    await screen.findByText('João Souza');

    await userEvent.click(screen.getByRole('button', { name: /Nova receita/ }));
    const modal = screen.getByRole('heading', { name: 'Nova receita' }).closest('form');
    await userEvent.click(within(modal).getByRole('button', { name: 'Controle especial' }));
    expect(screen.getByText('Endereço do paciente (obrigatório)')).toBeInTheDocument();

    await userEvent.type(screen.getByPlaceholderText('Buscar paciente...'), 'Mar');
    await userEvent.click(await screen.findByRole('button', { name: 'Maria Silva' }));
    await userEvent.selectOptions(screen.getByLabelText('Médico'), 'Dr. Ricardo — Ortopedia');
    await userEvent.type(screen.getByLabelText('Rua'), 'Rua A');
    await userEvent.click(screen.getByRole('button', { name: 'Emitir receita' }));

    expect(await screen.findByText('Preencha rua, número, cidade e estado do paciente.')).toBeInTheDocument();
    expect(criarReceita).not.toHaveBeenCalled();
  });

  it('controle especial envia o endereço completo', async () => {
    criarReceita.mockRejectedValue(new Error('O CRM do médico é obrigatório na receita de controle especial.'));
    render(<Receituario />);
    await screen.findByText('João Souza');

    await userEvent.click(screen.getByRole('button', { name: /Nova receita/ }));
    const modal = screen.getByRole('heading', { name: 'Nova receita' }).closest('form');
    await userEvent.click(within(modal).getByRole('button', { name: 'Controle especial' }));

    await userEvent.type(screen.getByPlaceholderText('Buscar paciente...'), 'Mar');
    await userEvent.click(await screen.findByRole('button', { name: 'Maria Silva' }));
    await userEvent.type(screen.getByLabelText('Rua'), 'Rua A');
    await userEvent.type(screen.getByLabelText('Número'), '10');
    await userEvent.type(screen.getByLabelText('Cidade'), 'Joinville');
    await userEvent.selectOptions(screen.getByLabelText('Estado'), 'SC');
    await userEvent.selectOptions(screen.getByLabelText('Médico'), 'Dr. Ricardo — Ortopedia');
    await userEvent.click(screen.getByRole('button', { name: 'Emitir receita' }));

    expect(criarReceita).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo: 'controle_especial',
        pacienteEndereco: expect.objectContaining({ rua: 'Rua A', numero: '10', cidade: 'Joinville', estado: 'SC' }),
      })
    );
    expect(
      await screen.findByText('O CRM do médico é obrigatório na receita de controle especial.')
    ).toBeInTheDocument();
  });
});
