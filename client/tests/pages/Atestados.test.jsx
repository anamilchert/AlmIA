import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Atestados from '../../src/pages/Atestados/Atestados';
import { listarAtestados, criarAtestado, cancelarAtestado } from '../../src/api/atestadoApi';
import { listarPacientes } from '../../src/api/pacienteApi';
import { buscarCid } from '../../src/api/cidApi';
import { getClinicConfig } from '../../src/api/clinicConfigApi';

vi.mock('../../src/api/atestadoApi', () => ({
  listarAtestados: vi.fn(),
  criarAtestado: vi.fn(),
  cancelarAtestado: vi.fn(),
}));
vi.mock('../../src/api/pacienteApi', () => ({ listarPacientes: vi.fn() }));
vi.mock('../../src/api/cidApi', () => ({ buscarCid: vi.fn() }));
vi.mock('../../src/api/clinicConfigApi', () => ({ getClinicConfig: vi.fn() }));

const atestados = [
  {
    _id: 't1', pacienteNome: 'Maria Silva', tipo: 'afastamento', medico: 'Dr. Ricardo', crm: 'CRM/SC 111',
    diasAfastamento: 3, texto: 'Atesto que o paciente Maria Silva necessita de 3 dias de afastamento.',
    emitidoEm: '2026-12-10T15:00:00.000Z', status: 'emitido', cid: 'M54.5',
  },
  {
    _id: 't2', pacienteNome: 'João Souza', tipo: 'comparecimento', medico: 'Dra. Ana',
    texto: 'Compareceu.', emitidoEm: '2026-12-11T15:00:00.000Z', status: 'emitido',
  },
  {
    _id: 't3', pacienteNome: 'Ana Lima', tipo: 'acompanhante', medico: 'Dr. Ricardo',
    texto: 'Acompanhou.', emitidoEm: '2026-12-09T15:00:00.000Z', status: 'cancelado',
    canceladoEm: '2026-12-09T18:00:00.000Z', motivoCancelamento: 'Erro de digitação',
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  listarAtestados.mockResolvedValue(atestados);
  listarPacientes.mockResolvedValue([{ _id: 'p1', nome: 'Maria Silva' }, { _id: 'p2', nome: 'Marcos Lima' }]);
  getClinicConfig.mockResolvedValue({
    dadosGerais: { nomeClinica: 'Clínica São Lucas' },
    medicos: [
      { nome: 'Dr. Ricardo', especialidade: 'Ortopedia', crm: 'CRM/SC 111' },
      { nome: 'Dra. Ana', especialidade: 'Clínica geral', crm: '' },
    ],
  });
  window.print = vi.fn();
  buscarCid.mockImplementation(async (q) =>
    q
      ? { recomendados: false, resultados: [{ codigo: 'M54.5', descricao: 'Dor lombar baixa' }, { codigo: 'M54', descricao: 'Dorsalgia' }] }
      : { recomendados: true, resultados: [{ codigo: 'J00', descricao: 'Nasofaringite aguda [resfriado comum]' }, { codigo: 'M54.5', descricao: 'Dor lombar baixa', usos: 9 }] }
  );
});

describe('Atestados — lista', () => {
  it('lista com tipo, situação e dias de afastamento', async () => {
    render(<Atestados />);

    expect(await screen.findByText('Maria Silva')).toBeInTheDocument();
    expect(screen.getByText(/3 dias/)).toBeInTheDocument();
    expect(screen.getByText('Cancelado')).toBeInTheDocument();
    expect(screen.getByText('Comparecimento')).toBeInTheDocument();
  });

  it('filtra por tipo', async () => {
    render(<Atestados />);
    await screen.findByText('Maria Silva');

    await userEvent.click(screen.getByRole('button', { name: 'Acompanhante' }));

    expect(screen.getByText('Ana Lima')).toBeInTheDocument();
    expect(screen.queryByText('Maria Silva')).not.toBeInTheDocument();
  });

  it('mostra mensagem quando não há atestados', async () => {
    listarAtestados.mockResolvedValue([]);
    render(<Atestados />);
    expect(await screen.findByText('Nenhum atestado encontrado.')).toBeInTheDocument();
  });

  it('mostra o erro ao listar', async () => {
    listarAtestados.mockRejectedValue(new Error('Erro ao listar atestados'));
    render(<Atestados />);
    expect(await screen.findByText('Erro ao listar atestados')).toBeInTheDocument();
  });

  it('visualiza o atestado com CID e imprime', async () => {
    render(<Atestados />);
    await userEvent.click(await screen.findByRole('button', { name: 'Visualizar atestado de Maria Silva' }));

    expect(await screen.findByText('Clínica São Lucas')).toBeInTheDocument();
    expect(screen.getByText(/necessita de 3 dias de afastamento/)).toBeInTheDocument();
    expect(screen.getByText('CID: M54.5')).toBeInTheDocument();
    expect(screen.getByText(/Dr\. Ricardo · CRM\/SC 111/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Imprimir/ }));
    expect(window.print).toHaveBeenCalled();
  });

  it('atestado cancelado mostra o motivo e não imprime', async () => {
    render(<Atestados />);
    await userEvent.click(await screen.findByRole('button', { name: 'Visualizar atestado de Ana Lima' }));

    expect(await screen.findByText(/Motivo: Erro de digitação/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Imprimir/ })).toBeDisabled();
  });

  it('cancela um atestado com motivo', async () => {
    cancelarAtestado.mockResolvedValue({ ...atestados[0], status: 'cancelado', canceladoEm: '2026-12-12T10:00:00.000Z', motivoCancelamento: 'Duplicado' });
    render(<Atestados />);

    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar atestado de Maria Silva' }));
    await userEvent.type(screen.getByLabelText('Motivo do cancelamento'), 'Duplicado');
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar atestado' }));

    expect(cancelarAtestado).toHaveBeenCalledWith('t1', 'Duplicado');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Cancelar atestado de Maria Silva' })).not.toBeInTheDocument());
  });

  it('mostra o erro ao cancelar', async () => {
    cancelarAtestado.mockRejectedValue(new Error('Informe o motivo do cancelamento.'));
    render(<Atestados />);

    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar atestado de Maria Silva' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar atestado' }));

    expect(await screen.findByText('Informe o motivo do cancelamento.')).toBeInTheDocument();
  });

  it('a recepção também vê Novo atestado e Cancelar', async () => {
    render(<Atestados />);
    expect(await screen.findByRole('button', { name: /Novo atestado/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancelar atestado de Maria Silva' })).toBeInTheDocument();
  });
});

async function abrirModal() {
  render(<Atestados />);
  await userEvent.click(await screen.findByRole('button', { name: /Novo atestado/ }));
  return within((await screen.findByRole('heading', { name: 'Novo atestado' })).closest('form'));
}

async function escolherPacienteEMedico(modal) {
  await userEvent.type(modal.getByPlaceholderText('Buscar paciente...'), 'Mar');
  await userEvent.click(await modal.findByRole('button', { name: 'Maria Silva' }));
  await waitFor(() => expect(modal.getByLabelText('Médico').querySelectorAll('option').length).toBeGreaterThan(1));
  await userEvent.selectOptions(modal.getByLabelText('Médico'), '0');
}

describe('ModalAtestado', () => {
  it('afastamento: gera o texto padrão com os dias e emite', async () => {
    criarAtestado.mockResolvedValue({ ...atestados[0], _id: 'novo' });
    const modal = await abrirModal();
    await escolherPacienteEMedico(modal);

    expect(modal.getByPlaceholderText('CRM/UF 00000')).toHaveValue('CRM/SC 111');
    await userEvent.type(modal.getByLabelText('Dias de afastamento'), '3');
    expect(modal.getByLabelText('Texto do atestado').value).toMatch(
      /^Atesto que o paciente Maria Silva necessita de 3 dias de afastamento/
    );

    await userEvent.click(modal.getByRole('button', { name: 'Emitir atestado' }));

    expect(criarAtestado).toHaveBeenCalledWith(
      expect.objectContaining({
        pacienteId: 'p1', anotacaoId: null, tipo: 'afastamento', medico: 'Dr. Ricardo', crm: 'CRM/SC 111',
        diasAfastamento: 3, cid: '', cidAutorizado: false,
        texto: expect.stringContaining('necessita de 3 dias de afastamento'),
      })
    );
    expect(criarAtestado.mock.calls[0][0].data).toMatch(/^\d{4}-\d{2}-\d{2}T12:00:00\.000Z$/);
    expect(await screen.findByRole('button', { name: /Imprimir/ })).toBeInTheDocument();
  });

  it('texto totalmente editável e com opção de restaurar o padrão', async () => {
    const modal = await abrirModal();
    await escolherPacienteEMedico(modal);
    await userEvent.type(modal.getByLabelText('Dias de afastamento'), '2');

    const campo = modal.getByLabelText('Texto do atestado');
    await userEvent.clear(campo);
    await userEvent.type(campo, 'Texto livre do médico.');
    await userEvent.type(modal.getByLabelText('Dias de afastamento'), '5');
    expect(campo).toHaveValue('Texto livre do médico.');

    await userEvent.click(modal.getByRole('button', { name: 'Restaurar texto padrão' }));
    expect(campo.value).toMatch(/necessita de 25 dias/);
  });

  it('o CID só vai com a autorização do paciente', async () => {
    criarAtestado.mockResolvedValue({ ...atestados[0] });
    const modal = await abrirModal();
    await escolherPacienteEMedico(modal);
    await userEvent.type(modal.getByLabelText('Dias de afastamento'), '1');

    expect(modal.queryByLabelText('CID')).not.toBeInTheDocument();
    await userEvent.click(modal.getByLabelText(/autorizou informar o CID/));
    await userEvent.type(modal.getByLabelText('Buscar CID'), 'lombar');
    await userEvent.click(await modal.findByRole('option', { name: /M54\.5/ }));
    expect(modal.getByText(/Dor lombar baixa/)).toBeInTheDocument();
    await userEvent.click(modal.getByRole('button', { name: 'Emitir atestado' }));

    expect(criarAtestado).toHaveBeenCalledWith(expect.objectContaining({ cid: 'M54.5', cidAutorizado: true }));
  });

  it('ao abrir a busca de CID mostra os mais usados da clínica', async () => {
    const modal = await abrirModal();
    await userEvent.click(modal.getByLabelText(/autorizou informar o CID/));
    await userEvent.click(modal.getByLabelText('Buscar CID'));

    expect(await modal.findByText('Mais usados')).toBeInTheDocument();
    expect(modal.getByRole('option', { name: /J00/ })).toBeInTheDocument();
    expect(buscarCid).toHaveBeenCalledWith('');
  });

  it('digitar a doença mostra os resultados e troca o título da lista', async () => {
    const modal = await abrirModal();
    await userEvent.click(modal.getByLabelText(/autorizou informar o CID/));
    await userEvent.type(modal.getByLabelText('Buscar CID'), 'lombar');

    expect(await modal.findByText('Resultados')).toBeInTheDocument();
    expect(modal.getByRole('option', { name: /Dorsalgia/ })).toBeInTheDocument();
    expect(buscarCid).toHaveBeenLastCalledWith('lombar');
  });

  it('escolhe o CID pelo teclado e permite trocar', async () => {
    const modal = await abrirModal();
    await userEvent.click(modal.getByLabelText(/autorizou informar o CID/));
    await userEvent.click(modal.getByLabelText('Buscar CID'));
    await modal.findByRole('option', { name: /J00/ });

    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(modal.getByText(/J00/)).toBeInTheDocument();
    expect(modal.queryByLabelText('Buscar CID')).not.toBeInTheDocument();

    await userEvent.click(modal.getByRole('button', { name: 'Trocar CID' }));
    expect(await modal.findByLabelText('Buscar CID')).toBeInTheDocument();
  });

  it('aceita um código digitado que não está na lista', async () => {
    buscarCid.mockResolvedValue({ recomendados: false, resultados: [] });
    criarAtestado.mockResolvedValue({ ...atestados[0] });
    const modal = await abrirModal();
    await escolherPacienteEMedico(modal);
    await userEvent.type(modal.getByLabelText('Dias de afastamento'), '2');
    await userEvent.click(modal.getByLabelText(/autorizou informar o CID/));
    await userEvent.type(modal.getByLabelText('Buscar CID'), 'u07.1');

    await userEvent.click(await modal.findByRole('option', { name: /mesmo assim/ }));
    await userEvent.click(modal.getByRole('button', { name: 'Emitir atestado' }));

    expect(criarAtestado).toHaveBeenCalledWith(expect.objectContaining({ cid: 'U07.1', cidAutorizado: true }));
  });

  it('mostra aviso quando não acha CID e quando a busca falha', async () => {
    buscarCid.mockResolvedValue({ recomendados: false, resultados: [] });
    const modal = await abrirModal();
    await userEvent.click(modal.getByLabelText(/autorizou informar o CID/));
    await userEvent.type(modal.getByLabelText('Buscar CID'), 'zzzz');
    expect(await modal.findByText('Nenhum CID encontrado.')).toBeInTheDocument();

    buscarCid.mockRejectedValue(new Error('Erro ao buscar CID'));
    await userEvent.type(modal.getByLabelText('Buscar CID'), 'a');
    expect(await modal.findByText('Erro ao buscar CID')).toBeInTheDocument();
  });

  it('exige escolher o CID quando a opção está marcada', async () => {
    const modal = await abrirModal();
    await escolherPacienteEMedico(modal);
    await userEvent.type(modal.getByLabelText('Dias de afastamento'), '2');
    await userEvent.click(modal.getByLabelText(/autorizou informar o CID/));

    await userEvent.click(modal.getByRole('button', { name: 'Emitir atestado' }));

    expect(await modal.findByText('Escolha o CID ou desmarque a opção.')).toBeInTheDocument();
    expect(criarAtestado).not.toHaveBeenCalled();
  });

  it('comparecimento: pede horários e não manda dias nem CID', async () => {
    criarAtestado.mockResolvedValue({ ...atestados[1] });
    const modal = await abrirModal();
    await userEvent.click(modal.getByRole('button', { name: 'Comparecimento' }));
    await escolherPacienteEMedico(modal);

    expect(modal.queryByLabelText('Dias de afastamento')).not.toBeInTheDocument();
    expect(modal.queryByLabelText(/autorizou informar o CID/)).not.toBeInTheDocument();
    await userEvent.type(modal.getByLabelText('Horário de entrada'), '08:00');
    await userEvent.type(modal.getByLabelText('Horário de saída'), '09:30');
    expect(modal.getByLabelText('Texto do atestado').value).toContain('no período das 08:00 às 09:30');

    await userEvent.click(modal.getByRole('button', { name: 'Emitir atestado' }));

    expect(criarAtestado).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo: 'comparecimento', horaInicio: '08:00', horaFim: '09:30', diasAfastamento: undefined, cid: '', acompanhanteNome: '',
      })
    );
  });

  it('acompanhante: exige o nome e usa no texto', async () => {
    criarAtestado.mockResolvedValue({ ...atestados[2] });
    const modal = await abrirModal();
    await userEvent.click(modal.getByRole('button', { name: 'Acompanhante' }));
    await escolherPacienteEMedico(modal);

    await userEvent.click(modal.getByRole('button', { name: 'Emitir atestado' }));
    expect(await modal.findByText('Informe o nome do acompanhante.')).toBeInTheDocument();
    expect(criarAtestado).not.toHaveBeenCalled();

    await userEvent.type(modal.getByLabelText('Nome do acompanhante'), 'José Silva');
    expect(modal.getByLabelText('Texto do atestado').value).toMatch(/^Atesto que José Silva acompanhou o paciente Maria Silva/);
    await userEvent.click(modal.getByRole('button', { name: 'Emitir atestado' }));

    expect(criarAtestado).toHaveBeenCalledWith(expect.objectContaining({ tipo: 'acompanhante', acompanhanteNome: 'José Silva' }));
  });

  it('valida paciente, médico e dias antes de enviar', async () => {
    const modal = await abrirModal();

    await userEvent.click(modal.getByRole('button', { name: 'Emitir atestado' }));
    expect(await modal.findByText('Escolha o paciente.')).toBeInTheDocument();

    await userEvent.type(modal.getByPlaceholderText('Buscar paciente...'), 'Mar');
    await userEvent.click(await modal.findByRole('button', { name: 'Maria Silva' }));
    await userEvent.click(modal.getByRole('button', { name: 'Emitir atestado' }));
    expect(await modal.findByText('Escolha o médico.')).toBeInTheDocument();

    await waitFor(() => expect(modal.getByLabelText('Médico').querySelectorAll('option').length).toBeGreaterThan(1));
    await userEvent.selectOptions(modal.getByLabelText('Médico'), '0');
    await userEvent.click(modal.getByRole('button', { name: 'Emitir atestado' }));
    expect(await modal.findByText('Informe os dias de afastamento.')).toBeInTheDocument();
    expect(criarAtestado).not.toHaveBeenCalled();
  });

  it('mostra o erro do servidor ao emitir', async () => {
    criarAtestado.mockRejectedValue(new Error('Erro ao emitir atestado'));
    const modal = await abrirModal();
    await escolherPacienteEMedico(modal);
    await userEvent.type(modal.getByLabelText('Dias de afastamento'), '2');
    await userEvent.click(modal.getByRole('button', { name: 'Emitir atestado' }));

    expect(await modal.findByText('Erro ao emitir atestado')).toBeInTheDocument();
  });
});
