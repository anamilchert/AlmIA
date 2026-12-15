const CAMPOS = ['cep', 'rua', 'numero', 'complemento', 'bairro', 'cidade', 'estado'];

const LIMITES = {
  cep: 9,
  rua: 150,
  numero: 20,
  complemento: 80,
  bairro: 80,
  cidade: 80,
  estado: 2,
};

function texto(valor) {
  return String(valor == null ? '' : valor).trim();
}

function formatarCep(valor) {
  const digitos = texto(valor).replace(/\D/g, '').slice(0, 8);
  return digitos.length > 5 ? `${digitos.slice(0, 5)}-${digitos.slice(5)}` : digitos;
}

function normalizarEndereco(bruto) {
  const origem = bruto && typeof bruto === 'object' ? bruto : {};
  const resultado = {};
  CAMPOS.forEach((campo) => {
    resultado[campo] = texto(origem[campo]).slice(0, LIMITES[campo]);
  });
  resultado.cep = formatarCep(origem.cep);
  resultado.estado = resultado.estado.toUpperCase();
  return resultado;
}

function enderecoVazio(endereco) {
  const e = normalizarEndereco(endereco);
  return CAMPOS.every((campo) => !e[campo]);
}

function enderecoCompleto(endereco) {
  const e = normalizarEndereco(endereco);
  return Boolean(e.rua && e.numero && e.cidade && e.estado);
}

function formatarEndereco(endereco) {
  const e = normalizarEndereco(endereco);
  const logradouro = [e.rua, e.numero, e.complemento].filter(Boolean).join(', ');
  const local = [e.cidade, e.estado].filter(Boolean).join('/');
  const partes = [logradouro, e.bairro, local].filter(Boolean);
  let linha = partes.join(' — ');
  if (e.cep) linha += `${linha ? ' — ' : ''}CEP ${e.cep}`;
  return linha;
}

module.exports = {
  CAMPOS,
  normalizarEndereco,
  enderecoVazio,
  enderecoCompleto,
  formatarEndereco,
};
