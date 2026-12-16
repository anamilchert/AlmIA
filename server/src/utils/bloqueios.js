const REGEX_DIA = /^\d{4}-\d{2}-\d{2}$/;
const FUSO = 'America/Sao_Paulo';

function diaDe(data) {
  return new Date(data).toLocaleDateString('en-CA', { timeZone: FUSO });
}

function acharBloqueio(bloqueios, dia) {
  return (bloqueios || []).find((b) => b.inicio <= dia && dia <= (b.fim || b.inicio)) || null;
}

function mensagemBloqueio(bloqueio) {
  const motivo = bloqueio.motivo ? ` (${bloqueio.motivo})` : '';
  return `A clínica não atende nesse dia${motivo}.`;
}

function dataValida(dia) {
  if (!REGEX_DIA.test(dia || '')) return false;
  const d = new Date(`${dia}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === dia;
}

function normalizarBloqueios(entrada) {
  if (!Array.isArray(entrada)) return { erro: 'Bloqueios inválidos.' };
  const lista = [];
  for (const item of entrada) {
    const inicio = String(item?.inicio || '').trim();
    const fim = String(item?.fim || inicio).trim();
    if (!dataValida(inicio) || !dataValida(fim)) return { erro: 'Informe datas válidas nos bloqueios.' };
    if (fim < inicio) return { erro: 'A data final do bloqueio não pode ser antes da inicial.' };
    lista.push({ inicio, fim, motivo: String(item?.motivo || '').trim().slice(0, 120) });
  }
  lista.sort((a, b) => a.inicio.localeCompare(b.inicio));
  return { lista };
}

module.exports = { diaDe, acharBloqueio, mensagemBloqueio, normalizarBloqueios };
