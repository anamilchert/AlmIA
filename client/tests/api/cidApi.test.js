import { describe, it, expect, vi, beforeEach } from 'vitest';
import { buscarCid } from '../../src/api/cidApi';

const fetchMock = vi.fn();
const resposta = (dados, ok = true) => ({ ok, json: () => Promise.resolve(dados) });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

describe('cidApi', () => {
  it('sem texto pede os recomendados', async () => {
    fetchMock.mockResolvedValue(resposta({ recomendados: true, resultados: [] }));
    await expect(buscarCid()).resolves.toEqual({ recomendados: true, resultados: [] });
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/cids$/);
  });

  it('com texto manda a consulta codificada', async () => {
    fetchMock.mockResolvedValue(resposta({ resultados: [] }));
    await buscarCid('  dor de cabeça ');
    expect(fetchMock.mock.calls[0][0]).toContain('/api/cids?q=dor%20de%20cabe%C3%A7a');
  });

  it('lança erro quando o servidor falha', async () => {
    fetchMock.mockResolvedValue(resposta({}, false));
    await expect(buscarCid('x')).rejects.toThrow('Erro ao buscar CID');
  });
});
