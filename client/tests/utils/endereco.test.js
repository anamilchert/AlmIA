import { describe, it, expect } from 'vitest';
import {
  ENDERECO_VAZIO,
  mascararCep,
  normalizarEndereco,
  enderecoVazio,
  enderecoCompleto,
  enderecosIguais,
  formatarEndereco,
  linhasEndereco,
} from '../../src/utils/endereco';

describe('endereco', () => {
  it('mascara o CEP e ignora o que não é número', () => {
    expect(mascararCep('89201100')).toBe('89201-100');
    expect(mascararCep('89.201-100xx9')).toBe('89201-100');
    expect(mascararCep('892')).toBe('892');
    expect(mascararCep(null)).toBe('');
  });

  it('normaliza espaços, CEP e estado', () => {
    expect(normalizarEndereco({ cep: '89201100', rua: ' Rua A ', estado: 'sc' })).toEqual({
      ...ENDERECO_VAZIO, cep: '89201-100', rua: 'Rua A', estado: 'SC',
    });
  });

  it('reconhece endereço vazio, inclusive de valores inválidos', () => {
    expect(enderecoVazio(undefined)).toBe(true);
    expect(enderecoVazio(ENDERECO_VAZIO)).toBe(true);
    expect(enderecoVazio({ rua: 'Rua A' })).toBe(false);
  });

  it('exige rua, número, cidade e estado para ser completo', () => {
    const base = { rua: 'Rua A', numero: '10', cidade: 'Joinville', estado: 'SC' };
    expect(enderecoCompleto(base)).toBe(true);
    ['rua', 'numero', 'cidade', 'estado'].forEach((campo) => {
      expect(enderecoCompleto({ ...base, [campo]: '' })).toBe(false);
    });
  });

  it('compara endereços ignorando espaços e máscara', () => {
    expect(enderecosIguais({ cep: '89201100', rua: 'Rua A ' }, { cep: '89201-100', rua: 'Rua A' })).toBe(true);
    expect(enderecosIguais({ rua: 'Rua A' }, { rua: 'Rua B' })).toBe(false);
    expect(enderecosIguais({}, undefined)).toBe(true);
  });

  it('formata em uma linha', () => {
    expect(
      formatarEndereco({
        cep: '89201100', rua: 'Rua A', numero: '10', complemento: 'ap 2', bairro: 'Centro', cidade: 'Joinville', estado: 'SC',
      })
    ).toBe('Rua A, 10, ap 2 — Centro — Joinville/SC — CEP 89201-100');
    expect(formatarEndereco({ rua: 'Rua A', numero: '10' })).toBe('Rua A, 10');
    expect(formatarEndereco({})).toBe('');
  });

  it('aceita endereço antigo em texto', () => {
    expect(formatarEndereco(' Rua A, 10 ')).toBe('Rua A, 10');
  });

  it('separa o endereço em linhas para exibir', () => {
    expect(
      linhasEndereco({
        cep: '89201100', rua: 'Rua A', numero: '10', complemento: 'ap 2', bairro: 'Centro', cidade: 'Joinville', estado: 'SC',
      })
    ).toEqual(['Rua A, 10, ap 2', 'Centro', 'Joinville/SC · CEP 89201-100']);
    expect(linhasEndereco({ rua: 'Rua A' })).toEqual(['Rua A']);
    expect(linhasEndereco({})).toEqual([]);
    expect(linhasEndereco('Rua Antiga, 5')).toEqual(['Rua Antiga, 5']);
  });
});
