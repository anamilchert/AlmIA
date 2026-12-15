import { describe, it, expect, vi, beforeEach } from 'vitest';
import { buscarCep } from '../../src/api/cepApi';

const fetchMock = vi.fn();
const resposta = (dados, ok = true) => ({ ok, json: () => Promise.resolve(dados) });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

describe('buscarCep', () => {
  it('consulta o ViaCEP só com os dígitos e devolve o endereço', async () => {
    fetchMock.mockResolvedValue(
      resposta({ logradouro: 'Rua A', bairro: 'Centro', localidade: 'Joinville', uf: 'SC', cep: '89201-100' })
    );

    await expect(buscarCep('89201-100')).resolves.toEqual({
      rua: 'Rua A', bairro: 'Centro', cidade: 'Joinville', estado: 'SC',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('https://viacep.com.br/ws/89201100/json/');
    expect(fetchMock.mock.calls[0][1]).toBeUndefined();
  });

  it('devolve null quando o CEP não existe', async () => {
    fetchMock.mockResolvedValue(resposta({ erro: true }));
    await expect(buscarCep('00000000')).resolves.toBeNull();
  });

  it('preenche com vazio os campos que o CEP não traz', async () => {
    fetchMock.mockResolvedValue(resposta({ logradouro: '', bairro: '', localidade: 'Joinville', uf: 'SC' }));
    await expect(buscarCep('89200000')).resolves.toEqual({
      rua: '', bairro: '', cidade: 'Joinville', estado: 'SC',
    });
  });

  it('lança erro para CEP com tamanho errado sem chamar a rede', async () => {
    await expect(buscarCep('123')).rejects.toThrow('CEP inválido.');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('lança erro quando o serviço responde com falha', async () => {
    fetchMock.mockResolvedValue(resposta({}, false));
    await expect(buscarCep('89201100')).rejects.toThrow('Não foi possível consultar o CEP.');
  });
});
