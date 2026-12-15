import { authFetch } from './auth';

const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/anotacoes`;

async function lerErro(res, padrao) {
  try {
    const corpo = await res.json();
    return corpo.erro || padrao;
  } catch {
    return padrao;
  }
}

export async function criarAnotacao(dados) {
  const res = await authFetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados)
  });
  if (!res.ok) throw new Error(await lerErro(res, 'Erro ao salvar anotação'));
  return res.json();
}

export async function atualizarAnotacao(id, texto) {
  const res = await authFetch(`${API_URL}/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texto })
  });
  if (!res.ok) throw new Error(await lerErro(res, 'Erro ao atualizar anotação'));
  return res.json();
}

export async function removerAnotacao(id) {
  const res = await authFetch(`${API_URL}/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error(await lerErro(res, 'Erro ao excluir anotação'));
  return res.json();
}
