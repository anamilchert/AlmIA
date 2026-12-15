import { describe, it, expect, vi, beforeEach } from 'vitest';
import { listarAtestados, criarAtestado, cancelarAtestado } from '../../src/api/atestadoApi';

const fetchMock = vi.fn();
const resposta = (dados, ok = true) => ({ ok, json: () => Promise.resolve(dados) });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

const casos = [
  ['listarAtestados', () => listarAtestados(), '/api/atestados', undefined, 'Erro ao listar atestados'],
  ['criarAtestado', () => criarAtestado({ pacienteId: 'p1' }), '/api/atestados', 'POST', 'Erro ao emitir atestado'],
  ['cancelarAtestado', () => cancelarAtestado('t1', 'erro'), '/api/atestados/t1/cancelar', 'PATCH', 'Erro ao cancelar atestado'],
];

describe('atestadoApi', () => {
  it.each(casos)('%s chama a URL certa e devolve o JSON', async (_nome, chamar, trechoUrl, metodo) => {
    fetchMock.mockResolvedValue(resposta({ ok: true }));

    await expect(chamar()).resolves.toEqual({ ok: true });

    const [url, opcoes] = fetchMock.mock.calls[0];
    expect(url).toContain(trechoUrl);
    expect(opcoes?.method).toBe(metodo);
  });

  it.each(casos)('%s usa a mensagem do servidor quando existe', async (_nome, chamar) => {
    fetchMock.mockResolvedValue(resposta({ erro: 'Informe o médico.' }, false));
    await expect(chamar()).rejects.toThrow('Informe o médico.');
  });

  it.each(casos)('%s usa a mensagem padrão quando o servidor não explica', async (_nome, chamar, _url, _metodo, mensagem) => {
    fetchMock.mockResolvedValue({ ok: false, json: () => Promise.reject(new Error('sem corpo')) });
    await expect(chamar()).rejects.toThrow(mensagem);
  });

  it('criarAtestado e cancelarAtestado enviam JSON', async () => {
    fetchMock.mockResolvedValue(resposta({}));
    await criarAtestado({ pacienteId: 'p1', tipo: 'afastamento' });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ pacienteId: 'p1', tipo: 'afastamento' });

    await cancelarAtestado('t1', 'Erro de digitação');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ motivo: 'Erro de digitação' });
  });
});
