import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ClinicConfig from '../../src/pages/ClinicConfig/ClinicConfig';
import { getClinicConfig, saveClinicConfig } from '../../src/api/clinicConfigApi';

vi.mock('../../src/api/clinicConfigApi', () => ({
  getClinicConfig: vi.fn(),
  saveClinicConfig: vi.fn(),
}));

const configBase = () => ({
  dadosGerais: {
    nomeClinica: 'Clínica Doutor Ortopedia',
    telefonePrincipal: '',
    endereco: '',
  },
  horarios: [],
  convenios: ['Amil'],
  listaEspecialidades: ['Ortopedia'],
  medicos: [{ nome: 'Dr. Ricardo', especialidade: 'Ortopedia', valorConsulta: 250 }],
  preparoExames: [],
  mensagensBot: { boasVindas: '', foraHorario: '' },
});

async function abrirSecao(nome) {
  await userEvent.click(screen.getByText(nome, { selector: '.page-nav-item' }));
}

beforeEach(() => {
  getClinicConfig.mockReset();
  saveClinicConfig.mockReset();
  getClinicConfig.mockResolvedValue(configBase());
  saveClinicConfig.mockImplementation(async (dados) => dados);
});

describe('ClinicConfig', () => {
  it('mostra "Carregando..." e depois a tela de configurações', async () => {
    render(<ClinicConfig />);
    expect(screen.getByText('Carregando configurações...')).toBeInTheDocument();
    expect(await screen.findByText('Configurações da clínica')).toBeInTheDocument();
  });

  it('avisa quando não consegue carregar as configurações', async () => {
    getClinicConfig.mockRejectedValue(new Error('fora do ar'));
    render(<ClinicConfig />);
    expect(await screen.findByText('Não foi possível carregar as configurações.')).toBeInTheDocument();
  });

  it('mostra o valor da consulta de cada médico', async () => {
    render(<ClinicConfig />);
    await screen.findByText('Configurações da clínica');
    await abrirSecao('Especialidades e médicos');

    expect(screen.getByLabelText('Valor da consulta de Dr. Ricardo')).toHaveValue(250);
  });

  it('adiciona um médico com o valor da consulta', async () => {
    render(<ClinicConfig />);
    await screen.findByText('Configurações da clínica');
    await abrirSecao('Especialidades e médicos');

    await userEvent.type(screen.getByPlaceholderText('Nome do médico...'), 'Dr. Paulo');
    await userEvent.selectOptions(screen.getByRole('combobox'), 'Ortopedia');
    fireEvent.change(screen.getByPlaceholderText('Valor (R$)'), { target: { value: '300' } });
    await userEvent.click(screen.getAllByRole('button', { name: /Adicionar/ })[1]);

    expect(screen.getByLabelText('Valor da consulta de Dr. Paulo')).toHaveValue(300);
  });

  it('adiciona um médico com CRM e permite editar o CRM depois', async () => {
    render(<ClinicConfig />);
    await screen.findByText('Configurações da clínica');
    await abrirSecao('Especialidades e médicos');

    await userEvent.type(screen.getByPlaceholderText('Nome do médico...'), 'Dr. Paulo');
    await userEvent.type(screen.getAllByPlaceholderText('CRM/UF 00000').at(-1), 'CRM/SC 555');
    await userEvent.click(screen.getAllByRole('button', { name: /Adicionar/ })[1]);

    const campo = screen.getByLabelText('CRM de Dr. Paulo');
    expect(campo).toHaveValue('CRM/SC 555');

    fireEvent.change(campo, { target: { value: 'CRM/SC 777' } });
    expect(screen.getByLabelText('CRM de Dr. Paulo')).toHaveValue('CRM/SC 777');
  });

  it('adiciona um médico sem valor quando o campo fica vazio', async () => {
    render(<ClinicConfig />);
    await screen.findByText('Configurações da clínica');
    await abrirSecao('Especialidades e médicos');

    await userEvent.type(screen.getByPlaceholderText('Nome do médico...'), 'Dra. Ana');
    await userEvent.click(screen.getAllByRole('button', { name: /Adicionar/ })[1]);

    expect(screen.getByLabelText('Valor da consulta de Dra. Ana')).toHaveValue(null);
  });

  it('atualiza o valor da consulta de um médico existente', async () => {
    render(<ClinicConfig />);
    await screen.findByText('Configurações da clínica');
    await abrirSecao('Especialidades e médicos');

    const campo = screen.getByLabelText('Valor da consulta de Dr. Ricardo');
    fireEvent.change(campo, { target: { value: '400' } });
    expect(campo).toHaveValue(400);

    fireEvent.change(campo, { target: { value: '-5' } });
    expect(campo).toHaveValue(null);
  });

  it('envia na hora de salvar o valor da consulta', async () => {
    render(<ClinicConfig />);
    await screen.findByText('Configurações da clínica');

    await abrirSecao('Especialidades e médicos');
    fireEvent.change(screen.getByLabelText('Valor da consulta de Dr. Ricardo'), {
      target: { value: '500' },
    });

    await userEvent.click(screen.getByRole('button', { name: /Salvar alterações/ }));

    expect(saveClinicConfig).toHaveBeenCalledWith(
      expect.objectContaining({
        medicos: [expect.objectContaining({ nome: 'Dr. Ricardo', valorConsulta: 500 })],
      })
    );
    await waitFor(() => expect(screen.getByText('Salvo').closest('span')).toHaveClass('visible'));
  });

  it('mostra o erro quando salvar falha', async () => {
    saveClinicConfig.mockRejectedValue(new Error('Erro na requisição.'));
    render(<ClinicConfig />);
    await screen.findByText('Configurações da clínica');

    await userEvent.click(screen.getByRole('button', { name: /Salvar alterações/ }));

    expect(await screen.findByText('Erro na requisição.')).toBeInTheDocument();
  });
});

describe('ClinicConfig — dias sem atendimento', () => {
  const preencher = (inicio, fim, motivo) => {
    fireEvent.change(screen.getByLabelText('Bloquear a partir de'), { target: { value: inicio } });
    if (fim) fireEvent.change(screen.getByLabelText('Bloquear até'), { target: { value: fim } });
    if (motivo) fireEvent.change(screen.getByLabelText('Motivo do bloqueio'), { target: { value: motivo } });
  };

  async function abrir() {
    render(<ClinicConfig />);
    await screen.findByText('Configurações da clínica');
    await abrirSecao('Horários');
  }

  it('avisa quando não há nenhum dia bloqueado', async () => {
    await abrir();
    expect(screen.getByText('Nenhum dia bloqueado.')).toBeInTheDocument();
  });

  it('bloqueia um período, mostra na lista e envia ao salvar', async () => {
    await abrir();

    preencher('2026-12-20', '2027-01-05', 'Férias');
    await userEvent.click(screen.getByRole('button', { name: /^Bloquear$/ }));

    expect(screen.getByText('20/12/2026 a 05/01/2027')).toBeInTheDocument();
    expect(screen.getByText('Férias')).toBeInTheDocument();
    expect(screen.queryByText('Nenhum dia bloqueado.')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Salvar alterações/ }));
    await waitFor(() => expect(saveClinicConfig).toHaveBeenCalled());
    expect(saveClinicConfig.mock.calls[0][0].bloqueios).toEqual([
      { inicio: '2026-12-20', fim: '2027-01-05', motivo: 'Férias' },
    ]);
  });

  it('sem data final bloqueia só o dia inicial', async () => {
    await abrir();

    preencher('2026-12-24');
    await userEvent.click(screen.getByRole('button', { name: /^Bloquear$/ }));

    expect(screen.getByText('24/12/2026')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Salvar alterações/ }));
    await waitFor(() => expect(saveClinicConfig).toHaveBeenCalled());
    expect(saveClinicConfig.mock.calls[0][0].bloqueios).toEqual([
      { inicio: '2026-12-24', fim: '2026-12-24', motivo: '' },
    ]);
  });

  it('exige a data inicial', async () => {
    await abrir();

    await userEvent.click(screen.getByRole('button', { name: /^Bloquear$/ }));

    expect(screen.getByText('Escolha a data inicial.')).toBeInTheDocument();
    expect(screen.getByText('Nenhum dia bloqueado.')).toBeInTheDocument();
  });

  it('recusa data final antes da inicial', async () => {
    await abrir();

    preencher('2026-12-30', '2026-12-20');
    await userEvent.click(screen.getByRole('button', { name: /^Bloquear$/ }));

    expect(screen.getByText('A data final não pode ser antes da inicial.')).toBeInTheDocument();
    expect(screen.getByText('Nenhum dia bloqueado.')).toBeInTheDocument();
  });

  it('mantém a lista em ordem de data', async () => {
    getClinicConfig.mockResolvedValue({
      ...configBase(),
      bloqueios: [{ inicio: '2027-02-10', fim: '2027-02-10', motivo: 'Congresso' }],
    });
    await abrir();

    preencher('2026-12-24');
    await userEvent.click(screen.getByRole('button', { name: /^Bloquear$/ }));

    const periodos = Array.from(document.querySelectorAll('.bloqueio-periodo')).map((n) => n.textContent);
    expect(periodos).toEqual(['24/12/2026', '10/02/2027']);
  });

  it('remove um bloqueio existente', async () => {
    getClinicConfig.mockResolvedValue({
      ...configBase(),
      bloqueios: [{ inicio: '2026-12-24', fim: '2026-12-24', motivo: 'Natal' }],
    });
    await abrir();

    await userEvent.click(screen.getByRole('button', { name: 'Remover bloqueio de 24/12/2026' }));

    expect(screen.queryByText('Natal')).not.toBeInTheDocument();
    expect(screen.getByText('Nenhum dia bloqueado.')).toBeInTheDocument();
  });
});

