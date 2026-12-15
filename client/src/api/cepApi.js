const URL_BASE = 'https://viacep.com.br/ws';

export async function buscarCep(cep) {
  const digitos = String(cep || '').replace(/\D/g, '');
  if (digitos.length !== 8) throw new Error('CEP inválido.');

  const res = await fetch(`${URL_BASE}/${digitos}/json/`);
  if (!res.ok) throw new Error('Não foi possível consultar o CEP.');

  const dados = await res.json();
  if (dados.erro) return null;

  return {
    rua: dados.logradouro || '',
    bairro: dados.bairro || '',
    cidade: dados.localidade || '',
    estado: dados.uf || '',
  };
}
