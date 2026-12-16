import { authFetch } from './auth';

const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/bloqueios`;

async function lerErro(res, padrao) {
  try {
    const corpo = await res.json();
    return corpo.erro || padrao;
  } catch {
    return padrao;
  }
}

export async function listarBloqueios() {
  const res = await authFetch(API_URL);
  if (!res.ok) throw new Error(await lerErro(res, 'Erro ao listar bloqueios'));
  return res.json();
}

export async function criarBloqueio(dados) {
  const res = await authFetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados)
  });
  if (!res.ok) throw new Error(await lerErro(res, 'Erro ao bloquear a agenda'));
  return res.json();
}

export async function removerBloqueio(id) {
  const res = await authFetch(`${API_URL}/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error(await lerErro(res, 'Erro ao liberar a agenda'));
  return res.json();
}
