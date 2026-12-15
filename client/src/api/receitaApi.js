import { authFetch } from './auth';

const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/receitas`;

async function lerErro(res, padrao) {
  try {
    const corpo = await res.json();
    return corpo.erro || padrao;
  } catch {
    return padrao;
  }
}

export async function listarReceitas() {
  const res = await authFetch(API_URL);
  if (!res.ok) throw new Error(await lerErro(res, 'Erro ao listar receitas'));
  return res.json();
}

export async function criarReceita(dados) {
  const res = await authFetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados)
  });
  if (!res.ok) throw new Error(await lerErro(res, 'Erro ao emitir receita'));
  return res.json();
}

export async function cancelarReceita(id, motivo) {
  const res = await authFetch(`${API_URL}/${id}/cancelar`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ motivo })
  });
  if (!res.ok) throw new Error(await lerErro(res, 'Erro ao cancelar receita'));
  return res.json();
}
