import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import EnderecoFields from '../../src/Components/EnderecoFields/EnderecoFields';
import { buscarCep } from '../../src/api/cepApi';
import { ENDERECO_VAZIO } from '../../src/utils/endereco';

vi.mock('../../src/api/cepApi', () => ({ buscarCep: vi.fn() }));

let ultimo;

function Wrapper({ inicial = ENDERECO_VAZIO, obrigatorio = false }) {
  const [valor, setValor] = useState(inicial);
  ultimo = valor;
  return <EnderecoFields value={valor} onChange={setValor} obrigatorio={obrigatorio} />;
}

beforeEach(() => {
  vi.clearAllMocks();
  ultimo = undefined;
});

describe('EnderecoFields', () => {
  it('mostra todos os campos do endereço', () => {
    render(<Wrapper />);
    ['CEP', 'Rua', 'Número', 'Complemento', 'Bairro', 'Cidade', 'Estado'].forEach((nome) => {
      expect(screen.getByLabelText(nome)).toBeInTheDocument();
    });
  });

  it('mascara o CEP enquanto digita e não consulta antes de 8 dígitos', async () => {
    render(<Wrapper />);
    await userEvent.type(screen.getByLabelText('CEP'), '89201');
    expect(screen.getByLabelText('CEP')).toHaveValue('89201');
    await userEvent.type(screen.getByLabelText('CEP'), '10');
    expect(screen.getByLabelText('CEP')).toHaveValue('89201-10');
    expect(buscarCep).not.toHaveBeenCalled();
  });

  it('preenche rua, bairro, cidade e estado ao completar o CEP e leva para o número', async () => {
    buscarCep.mockResolvedValue({ rua: 'Rua A', bairro: 'Centro', cidade: 'Joinville', estado: 'SC' });
    render(<Wrapper />);

    await userEvent.type(screen.getByLabelText('CEP'), '89201100');

    await waitFor(() => expect(screen.getByLabelText('Rua')).toHaveValue('Rua A'));
    expect(buscarCep).toHaveBeenCalledTimes(1);
    expect(buscarCep).toHaveBeenCalledWith('89201-100');
    expect(screen.getByLabelText('Bairro')).toHaveValue('Centro');
    expect(screen.getByLabelText('Cidade')).toHaveValue('Joinville');
    expect(screen.getByLabelText('Estado')).toHaveValue('SC');
    expect(screen.getByLabelText('CEP')).toHaveValue('89201-100');
    expect(screen.getByLabelText('Número')).toHaveFocus();
    expect(screen.getByText('Endereço preenchido pelo CEP.')).toBeInTheDocument();
  });

  it('mantém número e complemento já digitados ao buscar o CEP', async () => {
    buscarCep.mockResolvedValue({ rua: 'Rua A', bairro: 'Centro', cidade: 'Joinville', estado: 'SC' });
    render(<Wrapper inicial={{ ...ENDERECO_VAZIO, numero: '45', complemento: 'ap 2' }} />);

    await userEvent.type(screen.getByLabelText('CEP'), '89201100');

    await waitFor(() => expect(screen.getByLabelText('Rua')).toHaveValue('Rua A'));
    expect(ultimo.numero).toBe('45');
    expect(ultimo.complemento).toBe('ap 2');
  });

  it('avisa quando o CEP não existe e deixa preencher à mão', async () => {
    buscarCep.mockResolvedValue(null);
    render(<Wrapper />);

    await userEvent.type(screen.getByLabelText('CEP'), '00000000');

    expect(await screen.findByText('CEP não encontrado. Preencha o endereço manualmente.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Rua'), 'Rua Manual');
    expect(screen.getByLabelText('Rua')).toHaveValue('Rua Manual');
  });

  it('avisa quando a consulta do CEP falha', async () => {
    buscarCep.mockRejectedValue(new Error('rede'));
    render(<Wrapper />);

    await userEvent.type(screen.getByLabelText('CEP'), '89201100');

    expect(
      await screen.findByText('Não foi possível consultar o CEP agora. Preencha manualmente.')
    ).toBeInTheDocument();
  });

  it('permite escolher o estado e digitar os demais campos', async () => {
    render(<Wrapper />);
    await userEvent.type(screen.getByLabelText('Rua'), 'Rua A');
    await userEvent.type(screen.getByLabelText('Número'), '10');
    await userEvent.type(screen.getByLabelText('Cidade'), 'Joinville');
    await userEvent.selectOptions(screen.getByLabelText('Estado'), 'SC');

    expect(ultimo).toEqual({ ...ENDERECO_VAZIO, rua: 'Rua A', numero: '10', cidade: 'Joinville', estado: 'SC' });
  });

  it('marca os campos obrigatórios quando pedido', () => {
    render(<Wrapper obrigatorio />);
    expect(screen.getByText('Rua')).toHaveClass('end-obrigatorio');
    expect(screen.getByText('Número')).toHaveClass('end-obrigatorio');
    expect(screen.getByText('Cidade')).toHaveClass('end-obrigatorio');
    expect(screen.getByText('Estado')).toHaveClass('end-obrigatorio');
    expect(screen.getByText('Bairro')).not.toHaveClass('end-obrigatorio');
  });
});
