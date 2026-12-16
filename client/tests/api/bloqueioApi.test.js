import { describe, it, expect, vi, beforeEach } from 'vitest';
import { listarBloqueios, criarBloqueio, removerBloqueio } from '../../src/api/bloqueioApi';

const fetchMock = vi.fn();
const resposta = (dados, ok = true) => ({ ok, json: () => Promise.resolve(dados) });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

const casos = [
  ['listarBloqueios', () => listarBloqueios(), '/api/bloqueios', undefined, 'Erro ao listar bloqueios'],
  ['criarBloqueio', () => criarBloqueio({ inicio: '2026-12-24' }), '/api/bloqueios', 'POST', 'Erro ao bloquear a agenda'],
  ['removerBloqueio', () => removerBloqueio('b1'), '/api/bloqueios/b1', 'DELETE', 'Erro ao liberar a agenda'],
];

describe('bloqueioApi', () => {
  it.each(casos)('%s chama a URL certa e devolve o JSON', async (_nome, chamar, trechoUrl, metodo) => {
    fetchMock.mockResolvedValue(resposta({ ok: true }));

    await expect(chamar()).resolves.toEqual({ ok: true });

    const [url, opcoes] = fetchMock.mock.calls[0];
    expect(url).toContain(trechoUrl);
    expect(opcoes?.method).toBe(metodo);
  });

  it.each(casos)('%s usa a mensagem do servidor quando existe', async (_nome, chamar) => {
    fetchMock.mockResolvedValue(resposta({ erro: 'Não dá para bloquear dias que já passaram.' }, false));
    await expect(chamar()).rejects.toThrow('Não dá para bloquear dias que já passaram.');
  });

  it.each(casos)('%s usa a mensagem padrão quando o servidor não explica', async (_nome, chamar, _url, _metodo, mensagem) => {
    fetchMock.mockResolvedValue({ ok: false, json: () => Promise.reject(new Error('sem corpo')) });
    await expect(chamar()).rejects.toThrow(mensagem);
  });

  it('criarBloqueio envia o corpo em JSON', async () => {
    fetchMock.mockResolvedValue(resposta({}));
    await criarBloqueio({ inicio: '2026-12-22', horaInicio: '13:00', horaFim: '18:00' });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      inicio: '2026-12-22', horaInicio: '13:00', horaFim: '18:00',
    });
  });
});
