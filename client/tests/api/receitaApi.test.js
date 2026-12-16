import { describe, it, expect, vi, beforeEach } from 'vitest';
import { listarReceitas, criarReceita, cancelarReceita } from '../../src/api/receitaApi';

const fetchMock = vi.fn();
const resposta = (dados, ok = true) => ({ ok, json: () => Promise.resolve(dados) });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

const casos = [
  ['listarReceitas', () => listarReceitas(), '/api/receitas', undefined, 'Erro ao listar receitas'],
  ['criarReceita', () => criarReceita({ pacienteId: 'p1' }), '/api/receitas', 'POST', 'Erro ao emitir receita'],
  ['cancelarReceita', () => cancelarReceita('r1', 'erro'), '/api/receitas/r1/cancelar', 'PATCH', 'Erro ao cancelar receita'],
];

describe('receitaApi', () => {
  it.each(casos)('%s chama a URL certa e devolve o JSON', async (_nome, chamar, trechoUrl, metodo) => {
    fetchMock.mockResolvedValue(resposta({ ok: true }));

    await expect(chamar()).resolves.toEqual({ ok: true });

    const [url, opcoes] = fetchMock.mock.calls[0];
    expect(url).toContain(trechoUrl);
    expect(opcoes?.method).toBe(metodo);
  });

  it.each(casos)('%s usa a mensagem do servidor quando existe', async (_nome, chamar) => {
    fetchMock.mockResolvedValue(resposta({ erro: 'Sem permissão.' }, false));
    await expect(chamar()).rejects.toThrow('Sem permissão.');
  });

  it.each(casos)('%s usa a mensagem padrão quando o servidor não explica', async (_nome, chamar, _url, _metodo, mensagem) => {
    fetchMock.mockResolvedValue({ ok: false, json: () => Promise.reject(new Error('sem corpo')) });
    await expect(chamar()).rejects.toThrow(mensagem);
  });

  it('criarReceita e cancelarReceita enviam JSON', async () => {
    fetchMock.mockResolvedValue(resposta({}));
    await criarReceita({ pacienteId: 'p1', itens: [] });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ pacienteId: 'p1', itens: [] });

    await cancelarReceita('r1', 'duplicada');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ motivo: 'duplicada' });
  });
});
