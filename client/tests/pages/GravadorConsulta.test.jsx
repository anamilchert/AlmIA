import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import GravadorConsulta from '../../src/pages/HistoricoPaciente/GravadorConsulta';
import { transcreverAudio, resumirConsulta } from '../../src/api/consultaIAApi';

vi.mock('../../src/api/consultaIAApi', () => ({
  transcreverAudio: vi.fn(),
  resumirConsulta: vi.fn(),
}));

let gravadores;
let faixas;
let dadosDoGravador;

class GravadorFalso {
  static isTypeSupported(tipo) {
    return tipo === 'audio/webm;codecs=opus';
  }

  constructor(stream, opcoes) {
    this.stream = stream;
    this.opcoes = opcoes;
    this.state = 'inactive';
    this.mimeType = opcoes?.mimeType || '';
    this.pause = vi.fn(() => { this.state = 'paused'; });
    this.resume = vi.fn(() => { this.state = 'recording'; });
    gravadores.push(this);
  }

  start() {
    this.state = 'recording';
  }

  stop() {
    this.state = 'inactive';
    if (dadosDoGravador.length) {
      this.ondataavailable?.({ data: new Blob(dadosDoGravador, { type: this.mimeType || 'audio/webm' }) });
    }
    this.onstop?.();
  }
}

const esvaziar = () => act(async () => {
  for (let i = 0; i < 200; i += 1) await Promise.resolve();
});

async function comecarAGravar(onResumo = vi.fn()) {
  render(<GravadorConsulta onResumo={onResumo} />);
  await userEvent.click(screen.getByRole('button', { name: /Gravar consulta/ }));
  await userEvent.click(screen.getByLabelText(/O paciente foi avisado/));
  await userEvent.click(screen.getByRole('button', { name: /Iniciar gravação/ }));
  await screen.findByText('Gravando');
  return onResumo;
}

beforeEach(() => {
  vi.clearAllMocks();
  gravadores = [];
  dadosDoGravador = ['audio'];
  faixas = [{ stop: vi.fn() }];
  vi.stubGlobal('MediaRecorder', GravadorFalso);
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => faixas }) },
  });
  transcreverAudio.mockResolvedValue('Estou com dor no joelho.');
  resumirConsulta.mockResolvedValue('Queixa principal: dor no joelho.');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('GravadorConsulta — consentimento', () => {
  it('começa só com o botão Gravar consulta', () => {
    render(<GravadorConsulta onResumo={vi.fn()} />);
    expect(screen.getByRole('button', { name: /Gravar consulta/ })).toBeInTheDocument();
    expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();
  });

  it('só libera a gravação depois que o paciente concordar', async () => {
    render(<GravadorConsulta onResumo={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /Gravar consulta/ }));

    expect(screen.getByText(/O áudio e a conversa não ficam guardados/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Iniciar gravação/ })).toBeDisabled();

    await userEvent.click(screen.getByLabelText(/O paciente foi avisado/));
    expect(screen.getByRole('button', { name: /Iniciar gravação/ })).toBeEnabled();
    expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();
  });

  it('cancelar volta ao começo sem pedir o microfone', async () => {
    render(<GravadorConsulta onResumo={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /Gravar consulta/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.getByRole('button', { name: /Gravar consulta/ })).toBeInTheDocument();
    expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();
  });
});

describe('GravadorConsulta — microfone', () => {
  it('avisa quando o navegador não grava áudio', async () => {
    vi.stubGlobal('MediaRecorder', undefined);
    render(<GravadorConsulta onResumo={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /Gravar consulta/ }));
    await userEvent.click(screen.getByLabelText(/O paciente foi avisado/));
    await userEvent.click(screen.getByRole('button', { name: /Iniciar gravação/ }));

    expect(screen.getByText('Este navegador não consegue gravar áudio.')).toBeInTheDocument();
  });

  it('avisa quando a permissão do microfone é negada e continua no consentimento', async () => {
    navigator.mediaDevices.getUserMedia.mockRejectedValue(new Error('negado'));
    render(<GravadorConsulta onResumo={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /Gravar consulta/ }));
    await userEvent.click(screen.getByLabelText(/O paciente foi avisado/));
    await userEvent.click(screen.getByRole('button', { name: /Iniciar gravação/ }));

    expect(await screen.findByText(/Não consegui acessar o microfone/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Iniciar gravação/ })).toBeInTheDocument();
  });

  it('grava com taxa baixa e o formato que o navegador aceita', async () => {
    await comecarAGravar();
    expect(gravadores).toHaveLength(1);
    expect(gravadores[0].opcoes).toEqual({ audioBitsPerSecond: 32000, mimeType: 'audio/webm;codecs=opus' });
    expect(gravadores[0].state).toBe('recording');
  });
});

describe('GravadorConsulta — gravação', () => {
  it('pausa e retoma a gravação', async () => {
    await comecarAGravar();

    await userEvent.click(screen.getByRole('button', { name: /Pausar/ }));
    expect(gravadores[0].pause).toHaveBeenCalled();
    expect(screen.getByText('Pausado')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Retomar/ }));
    expect(gravadores[0].resume).toHaveBeenCalled();
    expect(screen.getByText('Gravando')).toBeInTheDocument();
  });

  it('mostra o tempo gravado e não conta enquanto está pausado', async () => {
    vi.useFakeTimers();
    render(<GravadorConsulta onResumo={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Gravar consulta/ }));
    fireEvent.click(screen.getByLabelText(/O paciente foi avisado/));
    fireEvent.click(screen.getByRole('button', { name: /Iniciar gravação/ }));
    await esvaziar();

    await act(async () => { vi.advanceTimersByTime(65000); });
    expect(screen.getByText('01:05')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Pausar/ }));
    await act(async () => { vi.advanceTimersByTime(30000); });
    expect(screen.getByText('01:05')).toBeInTheDocument();
  });

  it('encerra, transcreve, resume e entrega o resumo', async () => {
    const onResumo = await comecarAGravar();

    await userEvent.click(screen.getByRole('button', { name: /Encerrar e resumir/ }));

    await vi.waitFor(() => expect(onResumo).toHaveBeenCalledWith('Queixa principal: dor no joelho.'));
    expect(transcreverAudio).toHaveBeenCalledTimes(1);
    expect(transcreverAudio.mock.calls[0][0]).toBeInstanceOf(Blob);
    expect(resumirConsulta).toHaveBeenCalledWith('Estou com dor no joelho.');
    expect(faixas[0].stop).toHaveBeenCalled();
    expect(await screen.findByRole('button', { name: /Gravar consulta/ })).toBeInTheDocument();
  });

  it('encerra mesmo estando pausado', async () => {
    const onResumo = await comecarAGravar();
    await userEvent.click(screen.getByRole('button', { name: /Pausar/ }));

    await userEvent.click(screen.getByRole('button', { name: /Encerrar e resumir/ }));

    await vi.waitFor(() => expect(onResumo).toHaveBeenCalled());
  });

  it('divide a gravação longa em trechos e junta as transcrições em ordem', async () => {
    vi.useFakeTimers();
    transcreverAudio.mockResolvedValueOnce('Primeiro trecho.').mockResolvedValueOnce('Segundo trecho.');
    const onResumo = vi.fn();
    render(<GravadorConsulta onResumo={onResumo} />);
    fireEvent.click(screen.getByRole('button', { name: /Gravar consulta/ }));
    fireEvent.click(screen.getByLabelText(/O paciente foi avisado/));
    fireEvent.click(screen.getByRole('button', { name: /Iniciar gravação/ }));
    await esvaziar();

    await act(async () => { vi.advanceTimersByTime(601000); });
    expect(gravadores).toHaveLength(2);
    expect(gravadores[1].state).toBe('recording');

    fireEvent.click(screen.getByRole('button', { name: /Encerrar e resumir/ }));
    await esvaziar();

    expect(transcreverAudio).toHaveBeenCalledTimes(2);
    expect(resumirConsulta).toHaveBeenCalledWith('Primeiro trecho.\nSegundo trecho.');
    expect(onResumo).toHaveBeenCalledWith('Queixa principal: dor no joelho.');
  });

  it('encerra sozinha ao chegar no limite de 90 minutos', async () => {
    vi.useFakeTimers();
    const onResumo = vi.fn();
    render(<GravadorConsulta onResumo={onResumo} />);
    fireEvent.click(screen.getByRole('button', { name: /Gravar consulta/ }));
    fireEvent.click(screen.getByLabelText(/O paciente foi avisado/));
    fireEvent.click(screen.getByRole('button', { name: /Iniciar gravação/ }));
    await esvaziar();

    await act(async () => { vi.advanceTimersByTime(5400 * 1000); });
    await esvaziar();

    expect(onResumo).toHaveBeenCalled();
    expect(faixas[0].stop).toHaveBeenCalled();
  });
});

describe('GravadorConsulta — erros', () => {
  it('tenta de novo só os trechos que falharam', async () => {
    transcreverAudio.mockRejectedValueOnce(new Error('Não foi possível transcrever o áudio agora.'));
    const onResumo = await comecarAGravar();

    await userEvent.click(screen.getByRole('button', { name: /Encerrar e resumir/ }));
    expect(await screen.findByText('Não foi possível transcrever o áudio agora.')).toBeInTheDocument();
    expect(onResumo).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    await vi.waitFor(() => expect(onResumo).toHaveBeenCalledWith('Queixa principal: dor no joelho.'));
    expect(transcreverAudio).toHaveBeenCalledTimes(2);
    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(1);
  });

  it('se só o resumo falhar, não transcreve de novo', async () => {
    resumirConsulta.mockRejectedValueOnce(new Error('Não foi possível resumir a consulta agora.'));
    const onResumo = await comecarAGravar();

    await userEvent.click(screen.getByRole('button', { name: /Encerrar e resumir/ }));
    expect(await screen.findByText('Não foi possível resumir a consulta agora.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    await vi.waitFor(() => expect(onResumo).toHaveBeenCalled());
    expect(transcreverAudio).toHaveBeenCalledTimes(1);
    expect(resumirConsulta).toHaveBeenCalledTimes(2);
  });

  it('avisa quando a gravação não captou nada e permite descartar', async () => {
    dadosDoGravador = [];
    const onResumo = await comecarAGravar();

    await userEvent.click(screen.getByRole('button', { name: /Encerrar e resumir/ }));

    expect(await screen.findByText('Não ouvi nada na gravação.')).toBeInTheDocument();
    expect(transcreverAudio).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Descartar gravação' }));
    expect(screen.getByRole('button', { name: /Gravar consulta/ })).toBeInTheDocument();
    expect(onResumo).not.toHaveBeenCalled();
  });

  it('avisa quando a transcrição vem vazia', async () => {
    transcreverAudio.mockResolvedValue('   ');
    await comecarAGravar();

    await userEvent.click(screen.getByRole('button', { name: /Encerrar e resumir/ }));

    expect(await screen.findByText('Não ouvi nada na gravação.')).toBeInTheDocument();
    expect(resumirConsulta).not.toHaveBeenCalled();
  });

  it('mostra a mensagem do servidor quando não há conteúdo clínico', async () => {
    resumirConsulta.mockRejectedValue(new Error('Não encontrei conteúdo clínico na gravação.'));
    await comecarAGravar();

    await userEvent.click(screen.getByRole('button', { name: /Encerrar e resumir/ }));

    expect(await screen.findByText('Não encontrei conteúdo clínico na gravação.')).toBeInTheDocument();
  });
});

describe('GravadorConsulta — saída da tela', () => {
  it('para a gravação e libera o microfone se a tela for fechada', async () => {
    const onResumo = vi.fn();
    const { unmount } = render(<GravadorConsulta onResumo={onResumo} />);
    await userEvent.click(screen.getByRole('button', { name: /Gravar consulta/ }));
    await userEvent.click(screen.getByLabelText(/O paciente foi avisado/));
    await userEvent.click(screen.getByRole('button', { name: /Iniciar gravação/ }));
    await screen.findByText('Gravando');

    unmount();
    await esvaziar();

    expect(gravadores[0].state).toBe('inactive');
    expect(faixas[0].stop).toHaveBeenCalled();
    expect(transcreverAudio).not.toHaveBeenCalled();
    expect(onResumo).not.toHaveBeenCalled();
  });

  it('pede confirmação ao fechar a aba enquanto grava', async () => {
    await comecarAGravar();

    const evento = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(evento);

    expect(evento.defaultPrevented).toBe(true);
  });
});
