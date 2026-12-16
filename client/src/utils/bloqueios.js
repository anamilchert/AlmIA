export function acharBloqueio(bloqueios, dia) {
  return (bloqueios || []).find((b) => b.inicio <= dia && dia <= (b.fim || b.inicio)) || null;
}

function formatarDia(dia) {
  const [a, m, d] = dia.split('-');
  return `${d}/${m}/${a}`;
}

export function formatarPeriodo(bloqueio) {
  if (!bloqueio.fim || bloqueio.fim === bloqueio.inicio) return formatarDia(bloqueio.inicio);
  return `${formatarDia(bloqueio.inicio)} a ${formatarDia(bloqueio.fim)}`;
}

export function mensagemBloqueio(bloqueio) {
  return `A clínica não atende nesse dia${bloqueio.motivo ? ` (${bloqueio.motivo})` : ''}.`;
}
