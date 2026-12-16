export const TIPOS_ATESTADO = [
  { id: 'afastamento', rotulo: 'Afastamento', titulo: 'Atestado médico' },
  { id: 'comparecimento', rotulo: 'Comparecimento', titulo: 'Declaração de comparecimento' },
  { id: 'acompanhante', rotulo: 'Acompanhante', titulo: 'Atestado de acompanhante' }
];

export const ROTULO_ATESTADO = Object.fromEntries(TIPOS_ATESTADO.map((t) => [t.id, t.rotulo]));
export const TITULO_ATESTADO = Object.fromEntries(TIPOS_ATESTADO.map((t) => [t.id, t.titulo]));

function dois(n) {
  return String(n).padStart(2, '0');
}

export function hojeISO() {
  const agora = new Date();
  return `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`;
}

export function dataParaEnvio(iso) {
  return `${iso}T12:00:00.000Z`;
}

export function formatarDataISO(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return '___/___/______';
  const [ano, mes, dia] = iso.split('-');
  return `${dia}/${mes}/${ano}`;
}

export function textoPadrao({
  tipo, paciente = '', dias = '', data = '', horaInicio = '', horaFim = '', acompanhante = ''
}) {
  const quem = paciente ? `o paciente ${paciente}` : 'o paciente';
  const dataFmt = formatarDataISO(data);
  const periodo = horaInicio && horaFim ? `, no período das ${horaInicio} às ${horaFim}` : '';

  if (tipo === 'afastamento') {
    const n = Number(dias);
    const quantidade = Number.isInteger(n) && n > 0 ? `${n} ${n === 1 ? 'dia' : 'dias'}` : 'X dias';
    return `Atesto que ${quem} necessita de ${quantidade} de afastamento de suas atividades, a partir de ${dataFmt}.`;
  }

  if (tipo === 'comparecimento') {
    return `Atesto que ${quem} compareceu a consulta médica nesta clínica em ${dataFmt}${periodo}.`;
  }

  const nomeAcompanhante = acompanhante.trim() || '___________________';
  return `Atesto que ${nomeAcompanhante} acompanhou ${quem} em consulta médica nesta clínica em ${dataFmt}${periodo}.`;
}
