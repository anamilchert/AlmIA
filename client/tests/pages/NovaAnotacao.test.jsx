import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import NovaAnotacao from '../../src/pages/HistoricoPaciente/NovaAnotacao';

const campo = () => screen.getByLabelText('Nova anotação');

describe('NovaAnotacao', () => {
  it('começa vazia e sem aviso de IA', () => {
    render(<NovaAnotacao onSalvar={vi.fn()} onCancelar={vi.fn()} />);
    expect(campo()).toHaveValue('');
    expect(screen.queryByText(/Resumo gerado por IA/)).not.toBeInTheDocument();
  });

  it('preenche com o resumo da IA e pede revisão', () => {
    render(<NovaAnotacao rascunhoIA={{ id: 1, texto: 'Queixa principal: dor no joelho.' }} onSalvar={vi.fn()} onCancelar={vi.fn()} />);
    expect(campo()).toHaveValue('Queixa principal: dor no joelho.');
    expect(screen.getByText(/Resumo gerado por IA a partir da gravação/)).toBeInTheDocument();
  });

  it('acrescenta o resumo ao que o médico já escreveu', async () => {
    const { rerender } = render(<NovaAnotacao onSalvar={vi.fn()} onCancelar={vi.fn()} />);
    await userEvent.type(campo(), 'Paciente ansioso.');

    rerender(<NovaAnotacao rascunhoIA={{ id: 1, texto: 'Queixa principal: dor.' }} onSalvar={vi.fn()} onCancelar={vi.fn()} />);

    expect(campo()).toHaveValue('Paciente ansioso.\n\nQueixa principal: dor.');
  });

  it('não repete o mesmo resumo quando a tela renderiza de novo', () => {
    const rascunho = { id: 1, texto: 'Queixa principal: dor.' };
    const { rerender } = render(<NovaAnotacao rascunhoIA={rascunho} onSalvar={vi.fn()} onCancelar={vi.fn()} />);
    rerender(<NovaAnotacao rascunhoIA={{ ...rascunho }} onSalvar={vi.fn()} onCancelar={vi.fn()} />);
    expect(campo()).toHaveValue('Queixa principal: dor.');
  });

  it('acrescenta um segundo resumo diferente', () => {
    const { rerender } = render(<NovaAnotacao rascunhoIA={{ id: 1, texto: 'Primeiro.' }} onSalvar={vi.fn()} onCancelar={vi.fn()} />);
    rerender(<NovaAnotacao rascunhoIA={{ id: 2, texto: 'Segundo.' }} onSalvar={vi.fn()} onCancelar={vi.fn()} />);
    expect(campo()).toHaveValue('Primeiro.\n\nSegundo.');
  });

  it('salva o texto revisado pelo médico', async () => {
    const onSalvar = vi.fn().mockResolvedValue();
    render(<NovaAnotacao rascunhoIA={{ id: 1, texto: 'Queixa principal: dor.' }} onSalvar={onSalvar} onCancelar={vi.fn()} />);

    await userEvent.type(campo(), ' Sem febre.');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar anotação' }));

    expect(onSalvar).toHaveBeenCalledWith('Queixa principal: dor. Sem febre.');
  });

  it('recusa salvar sem texto e mostra o erro do salvamento', async () => {
    const onSalvar = vi.fn().mockRejectedValue(new Error('Falha ao salvar'));
    render(<NovaAnotacao onSalvar={onSalvar} onCancelar={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Salvar anotação' }));
    expect(screen.getByText('Escreva a anotação.')).toBeInTheDocument();
    expect(onSalvar).not.toHaveBeenCalled();

    await userEvent.type(campo(), 'algo');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar anotação' }));
    expect(await screen.findByText('Falha ao salvar')).toBeInTheDocument();
  });

  it('cancelar chama onCancelar', async () => {
    const onCancelar = vi.fn();
    render(<NovaAnotacao onSalvar={vi.fn()} onCancelar={onCancelar} />);
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancelar).toHaveBeenCalled();
  });
});
