import { describe, it, expect, vi, beforeEach } from 'vitest';
import { transcreverAudio, resumirConsulta } from '../../src/api/consultaIAApi';

const fetchMock = vi.fn();
const resposta = (dados, ok = true) => ({ ok, json: () => Promise.resolve(dados) });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

describe('transcreverAudio', () => {
  it('envia o áudio como formulário e devolve o texto', async () => {
    fetchMock.mockResolvedValue(resposta({ texto: 'dor no joelho' }));
    const blob = new Blob(['abc'], { type: 'audio/webm;codecs=opus' });

    await expect(transcreverAudio(blob)).resolves.toBe('dor no joelho');

    const [url, opcoes] = fetchMock.mock.calls[0];
    expect(url).toContain('/api/consulta-ia/transcrever');
    expect(opcoes.method).toBe('POST');
    expect(opcoes.body).toBeInstanceOf(FormData);
    expect(opcoes.body.get('audio').name).toBe('consulta.webm');
    expect(opcoes.headers?.['Content-Type']).toBeUndefined();
  });

  it('escolhe a extensão pelo tipo do áudio', async () => {
    fetchMock.mockResolvedValue(resposta({ texto: 'x' }));
    await transcreverAudio(new Blob(['a'], { type: 'audio/mp4' }));
    expect(fetchMock.mock.calls[0][1].body.get('audio').name).toBe('consulta.mp4');

    await transcreverAudio(new Blob(['a'], { type: 'audio/ogg;codecs=opus' }));
    expect(fetchMock.mock.calls[1][1].body.get('audio').name).toBe('consulta.ogg');
  });

  it('devolve texto vazio quando a resposta não traz texto', async () => {
    fetchMock.mockResolvedValue(resposta({}));
    await expect(transcreverAudio(new Blob(['a'], { type: 'audio/webm' }))).resolves.toBe('');
  });

  it('usa a mensagem do servidor ou a padrão em caso de erro', async () => {
    fetchMock.mockResolvedValue(resposta({ erro: 'Não foi possível transcrever o áudio agora.' }, false));
    await expect(transcreverAudio(new Blob(['a']))).rejects.toThrow('Não foi possível transcrever o áudio agora.');

    fetchMock.mockResolvedValue({ ok: false, json: () => Promise.reject(new Error('sem corpo')) });
    await expect(transcreverAudio(new Blob(['a']))).rejects.toThrow('Erro ao transcrever o áudio');
  });
});

describe('resumirConsulta', () => {
  it('envia a transcrição em JSON e devolve o resumo', async () => {
    fetchMock.mockResolvedValue(resposta({ resumo: 'Queixa principal: dor.' }));

    await expect(resumirConsulta('conversa')).resolves.toBe('Queixa principal: dor.');

    const [url, opcoes] = fetchMock.mock.calls[0];
    expect(url).toContain('/api/consulta-ia/resumir');
    expect(opcoes.method).toBe('POST');
    expect(JSON.parse(opcoes.body)).toEqual({ transcricao: 'conversa' });
  });

  it('devolve texto vazio quando a resposta não traz resumo', async () => {
    fetchMock.mockResolvedValue(resposta({}));
    await expect(resumirConsulta('x')).resolves.toBe('');
  });

  it('usa a mensagem do servidor ou a padrão em caso de erro', async () => {
    fetchMock.mockResolvedValue(resposta({ erro: 'Não encontrei conteúdo clínico na gravação.' }, false));
    await expect(resumirConsulta('x')).rejects.toThrow('Não encontrei conteúdo clínico na gravação.');

    fetchMock.mockResolvedValue({ ok: false, json: () => Promise.reject(new Error('sem corpo')) });
    await expect(resumirConsulta('x')).rejects.toThrow('Erro ao resumir a consulta');
  });
});
