const REGEX_DIA = /^\d{4}-\d{2}-\d{2}$/;
const REGEX_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const FUSO = 'America/Sao_Paulo';
const PASSO_MINUTOS = 30;

function diaDe(data) {
  return new Date(data).toLocaleDateString('en-CA', { timeZone: FUSO });
}

function horaDe(data) {
  return new Date(data).toLocaleTimeString('en-GB', {
    timeZone: FUSO,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  });
}

function paraMinutos(hora) {
  const [h, m] = String(hora || '').split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function ehDiaInteiro(bloqueio) {
  return !bloqueio.horaInicio && !bloqueio.horaFim;
}

function cobreDia(bloqueio, dia) {
  return bloqueio.inicio <= dia && dia <= (bloqueio.fim || bloqueio.inicio);
}

function bloqueioDiaInteiro(bloqueios, dia) {
  return (bloqueios || []).find((b) => cobreDia(b, dia) && ehDiaInteiro(b)) || null;
}

function bloqueioNoHorario(bloqueios, dia, hora, duracao = PASSO_MINUTOS) {
  const inicio = paraMinutos(hora);
  return (
    (bloqueios || []).find((b) => {
      if (!cobreDia(b, dia)) return false;
      if (ehDiaInteiro(b)) return true;
      if (inicio === null) return false;
      return inicio < paraMinutos(b.horaFim) && inicio + duracao > paraMinutos(b.horaInicio);
    }) || null
  );
}

function sufixoMotivo(bloqueio) {
  return bloqueio.motivo ? ` (${bloqueio.motivo})` : '';
}

function mensagemBloqueio(bloqueio) {
  if (ehDiaInteiro(bloqueio)) return `A clínica não atende nesse dia${sufixoMotivo(bloqueio)}.`;
  return `A agenda está bloqueada das ${bloqueio.horaInicio} às ${bloqueio.horaFim}${sufixoMotivo(bloqueio)}.`;
}

function formatarPeriodoBloqueio(bloqueio) {
  const fim = bloqueio.fim || bloqueio.inicio;
  const periodo = fim === bloqueio.inicio ? bloqueio.inicio : `${bloqueio.inicio} a ${fim}`;
  const horas = ehDiaInteiro(bloqueio) ? '' : ` das ${bloqueio.horaInicio} às ${bloqueio.horaFim}`;
  return `${periodo}${horas}${sufixoMotivo(bloqueio)}`;
}

function dataValida(dia) {
  if (!REGEX_DIA.test(dia || '')) return false;
  const d = new Date(`${dia}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === dia;
}

function normalizarBloqueio(entrada) {
  const inicio = String(entrada?.inicio || '').trim();
  const fim = String(entrada?.fim || inicio).trim();
  const horaInicio = String(entrada?.horaInicio || '').trim();
  const horaFim = String(entrada?.horaFim || '').trim();

  if (!dataValida(inicio) || !dataValida(fim)) return { erro: 'Informe uma data válida.' };
  if (fim < inicio) return { erro: 'A data final não pode ser antes da inicial.' };

  if (horaInicio || horaFim) {
    if (!REGEX_HORA.test(horaInicio) || !REGEX_HORA.test(horaFim)) {
      return { erro: 'Informe o horário de início e de fim.' };
    }
    if (horaFim <= horaInicio) return { erro: 'O horário final precisa ser depois do inicial.' };
  }

  return {
    bloqueio: {
      inicio,
      fim,
      horaInicio,
      horaFim,
      motivo: String(entrada?.motivo || '').trim().slice(0, 120)
    }
  };
}

module.exports = {
  diaDe,
  horaDe,
  ehDiaInteiro,
  bloqueioDiaInteiro,
  bloqueioNoHorario,
  mensagemBloqueio,
  formatarPeriodoBloqueio,
  normalizarBloqueio
};
