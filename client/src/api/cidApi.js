import { authFetch } from './auth';

const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/cids`;

export async function buscarCid(consulta = '') {
  const texto = consulta.trim();
  const sufixo = texto ? `?q=${encodeURIComponent(texto)}` : '';
  const res = await authFetch(`${API_URL}${sufixo}`);
  if (!res.ok) throw new Error('Erro ao buscar CID');
  return res.json();
}
