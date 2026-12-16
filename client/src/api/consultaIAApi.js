import { authFetch } from './auth';

const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/consulta-ia`;

async function lerErro(res, padrao) {
  try {
    const corpo = await res.json();
    return corpo.erro || padrao;
  } catch {
    return padrao;
  }
}

function extensaoDo(blob) {
  const tipo = String(blob.type || '').split(';')[0];
  if (tipo === 'audio/mp4') return 'mp4';
  if (tipo === 'audio/ogg') return 'ogg';
  return 'webm';
}

export async function transcreverAudio(blob) {
  const form = new FormData();
  form.append('audio', blob, `consulta.${extensaoDo(blob)}`);
  const res = await authFetch(`${API_URL}/transcrever`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(await lerErro(res, 'Erro ao transcrever o áudio'));
  const corpo = await res.json();
  return corpo.texto || '';
}

export async function resumirConsulta(transcricao) {
  const res = await authFetch(`${API_URL}/resumir`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transcricao })
  });
  if (!res.ok) throw new Error(await lerErro(res, 'Erro ao resumir a consulta'));
  const corpo = await res.json();
  return corpo.resumo || '';
}
