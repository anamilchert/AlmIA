export const ENDERECO_VAZIO = {
  cep: '',
  rua: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  estado: '',
};

export const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

const CAMPOS = Object.keys(ENDERECO_VAZIO);

export function mascararCep(valor) {
  const digitos = String(valor || '').replace(/\D/g, '').slice(0, 8);
  return digitos.length > 5 ? `${digitos.slice(0, 5)}-${digitos.slice(5)}` : digitos;
}

export function normalizarEndereco(endereco) {
  const origem = endereco && typeof endereco === 'object' ? endereco : {};
  const resultado = {};
  CAMPOS.forEach((campo) => {
    resultado[campo] = String(origem[campo] ?? '').trim();
  });
  resultado.cep = mascararCep(resultado.cep);
  resultado.estado = resultado.estado.toUpperCase();
  return resultado;
}

export function enderecoVazio(endereco) {
  const e = normalizarEndereco(endereco);
  return CAMPOS.every((campo) => !e[campo]);
}

export function enderecoCompleto(endereco) {
  const e = normalizarEndereco(endereco);
  return Boolean(e.rua && e.numero && e.cidade && e.estado);
}

export function enderecosIguais(a, b) {
  const x = normalizarEndereco(a);
  const y = normalizarEndereco(b);
  return CAMPOS.every((campo) => x[campo] === y[campo]);
}

export function formatarEndereco(endereco) {
  if (typeof endereco === 'string') return endereco.trim();
  const e = normalizarEndereco(endereco);
  const logradouro = [e.rua, e.numero, e.complemento].filter(Boolean).join(', ');
  const local = [e.cidade, e.estado].filter(Boolean).join('/');
  let linha = [logradouro, e.bairro, local].filter(Boolean).join(' — ');
  if (e.cep) linha += `${linha ? ' — ' : ''}CEP ${e.cep}`;
  return linha;
}

export function linhasEndereco(endereco) {
  if (typeof endereco === 'string') return endereco.trim() ? [endereco.trim()] : [];
  const e = normalizarEndereco(endereco);
  const local = [e.cidade, e.estado].filter(Boolean).join('/');
  return [
    [e.rua, e.numero, e.complemento].filter(Boolean).join(', '),
    e.bairro,
    [local, e.cep && `CEP ${e.cep}`].filter(Boolean).join(' · '),
  ].filter(Boolean);
}
