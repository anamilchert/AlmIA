import { describe, it, expect, vi, beforeEach } from 'vitest';
import { criarAnotacao, atualizarAnotacao, removerAnotacao } from '../../src/api/anotacaoApi';

const fetchMock = vi.fn();
const resposta = (dados, ok = true) => ({ ok, json: () => Promise.resolve(dados) });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

const casos = [
  ['criarAnotacao', () => criarAnotacao({ pacienteId: 'p1', texto: 'x' }), '/api/anotacoes', 'POST', 'Erro ao salvar anotação'],
  ['atualizarAnotacao', () => atualizarAnotacao('a1', 'novo'), '/api/anotacoes/a1', 'PATCH', 'Erro ao atualizar anotação'],
  ['removerAnotacao', () => removerAnotacao('a1'), '/api/anotacoes/a1', 'DELETE', 'Erro ao excluir anotação'],
];

describe('anotacaoApi', () => {
  it.each(casos)('%s chama a URL certa e devolve o JSON', async (_nome, chamar, trechoUrl, metodo) => {
    fetchMock.mockResolvedValue(resposta({ ok: true }));

    await expect(chamar()).resolves.toEqual({ ok: true });

    const [url, opcoes] = fetchMock.mock.calls[0];
    expect(url).toContain(trechoUrl);
    expect(opcoes?.method).toBe(metodo);
  });

  it.each(casos)('%s usa a mensagem do servidor quando existe', async (_nome, chamar) => {
    fetchMock.mockResolvedValue(resposta({ erro: 'Só quem escreveu a anotação pode alterá-la.' }, false));
    await expect(chamar()).rejects.toThrow('Só quem escreveu a anotação pode alterá-la.');
  });

  it.each(casos)('%s usa a mensagem padrão quando o servidor não explica', async (_nome, chamar, _url, _metodo, mensagem) => {
    fetchMock.mockResolvedValue({ ok: false, json: () => Promise.reject(new Error('sem corpo')) });
    await expect(chamar()).rejects.toThrow(mensagem);
  });

  it('criarAnotacao e atualizarAnotacao enviam JSON', async () => {
    fetchMock.mockResolvedValue(resposta({}));
    await criarAnotacao({ pacienteId: 'p1', agendamentoId: 'ag1', texto: 'x' });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ pacienteId: 'p1', agendamentoId: 'ag1', texto: 'x' });

    await atualizarAnotacao('a1', 'novo');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ texto: 'novo' });
  });
});
