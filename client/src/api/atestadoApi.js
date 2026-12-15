import { authFetch } from './auth';

const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/atestados`;

async function lerErro(res, padrao) {
  try {
    const corpo = await res.json();
    return corpo.erro || padrao;
  } catch {
    return padrao;
  }
}

export async function listarAtestados() {
  const res = await authFetch(API_URL);
  if (!res.ok) throw new Error(await lerErro(res, 'Erro ao listar atestados'));
  return res.json();
}

export async function criarAtestado(dados) {
  const res = await authFetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados)
  });
  if (!res.ok) throw new Error(await lerErro(res, 'Erro ao emitir atestado'));
  return res.json();
}

export async function cancelarAtestado(id, motivo) {
  const res = await authFetch(`${API_URL}/${id}/cancelar`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ motivo })
  });
  if (!res.ok) throw new Error(await lerErro(res, 'Erro ao cancelar atestado'));
  return res.json();
}
