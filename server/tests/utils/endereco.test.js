const {
  normalizarEndereco,
  enderecoVazio,
  enderecoCompleto,
  formatarEndereco,
} = require('../../src/utils/endereco');

describe('normalizarEndereco', () => {
  it('limpa espaços, formata o CEP e deixa o estado em maiúsculas', () => {
    expect(
      normalizarEndereco({ cep: '89201100', rua: '  Rua A ', numero: ' 10', estado: 'sc', cidade: 'Joinville' })
    ).toEqual({
      cep: '89201-100', rua: 'Rua A', numero: '10', complemento: '', bairro: '', cidade: 'Joinville', estado: 'SC',
    });
  });

  it('descarta letras do CEP e limita o tamanho', () => {
    expect(normalizarEndereco({ cep: '89.201-100xx99' }).cep).toBe('89201-100');
    expect(normalizarEndereco({ estado: 'SCX' }).estado).toBe('SC');
    expect(normalizarEndereco({ rua: 'a'.repeat(400) }).rua).toHaveLength(150);
  });

  it('aceita valores inválidos sem quebrar', () => {
    expect(enderecoVazio(normalizarEndereco(null))).toBe(true);
    expect(enderecoVazio('Rua A, 10')).toBe(true);
    expect(enderecoVazio(undefined)).toBe(true);
  });
});

describe('enderecoCompleto', () => {
  it('exige rua, número, cidade e estado', () => {
    const base = { rua: 'Rua A', numero: '10', cidade: 'Joinville', estado: 'SC' };
    expect(enderecoCompleto(base)).toBe(true);
    expect(enderecoCompleto({ ...base, numero: '' })).toBe(false);
    expect(enderecoCompleto({ ...base, estado: ' ' })).toBe(false);
    expect(enderecoCompleto({ ...base, rua: '' })).toBe(false);
    expect(enderecoCompleto({ ...base, cidade: '' })).toBe(false);
  });
});

describe('formatarEndereco', () => {
  it('monta a linha completa', () => {
    expect(
      formatarEndereco({
        cep: '89201100', rua: 'Rua A', numero: '10', complemento: 'ap 2', bairro: 'Centro', cidade: 'Joinville', estado: 'SC',
      })
    ).toBe('Rua A, 10, ap 2 — Centro — Joinville/SC — CEP 89201-100');
  });

  it('pula o que está vazio', () => {
    expect(formatarEndereco({ rua: 'Rua A', numero: '10' })).toBe('Rua A, 10');
    expect(formatarEndereco({})).toBe('');
  });
});
