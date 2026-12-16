const PASSO_MINUTOS = 30;

function formatarDia(dia) {
  const [a, m, d] = dia.split('-');
  return `${d}/${m}/${a}`;
}

function paraMinutos(hora) {
  const [h, m] = String(hora || '').split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

export function ehDiaInteiro(bloqueio) {
  return !bloqueio.horaInicio && !bloqueio.horaFim;
}

export function bloqueiosDoDia(bloqueios, dia) {
  return (bloqueios || []).filter((b) => b.inicio <= dia && dia <= (b.fim || b.inicio));
}

export function bloqueioDiaInteiro(bloqueios, dia) {
  return bloqueiosDoDia(bloqueios, dia).find(ehDiaInteiro) || null;
}

export function bloqueioNoHorario(bloqueios, dia, hora, duracao = PASSO_MINUTOS) {
  const inicio = paraMinutos(hora);
  return (
    bloqueiosDoDia(bloqueios, dia).find((b) => {
      if (ehDiaInteiro(b)) return true;
      if (inicio === null) return false;
      return inicio < paraMinutos(b.horaFim) && inicio + duracao > paraMinutos(b.horaInicio);
    }) || null
  );
}

export function formatarPeriodo(bloqueio) {
  if (!bloqueio.fim || bloqueio.fim === bloqueio.inicio) return formatarDia(bloqueio.inicio);
  return `${formatarDia(bloqueio.inicio)} a ${formatarDia(bloqueio.fim)}`;
}

export function descreverHorario(bloqueio) {
  if (ehDiaInteiro(bloqueio)) return 'Dia inteiro';
  return `das ${bloqueio.horaInicio} às ${bloqueio.horaFim}`;
}

export function mensagemBloqueio(bloqueio) {
  const motivo = bloqueio.motivo ? ` (${bloqueio.motivo})` : '';
  if (ehDiaInteiro(bloqueio)) return `A clínica não atende nesse dia${motivo}.`;
  return `A agenda está bloqueada ${descreverHorario(bloqueio)}${motivo}.`;
}
