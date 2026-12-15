import { describe, it, expect } from 'vitest';
import {
  textoPadrao, formatarDataISO, dataParaEnvio, hojeISO, ROTULO_ATESTADO, TITULO_ATESTADO,
} from '../../src/utils/atestado';

describe('textoPadrao', () => {
  it('afastamento usa o número de dias', () => {
    expect(textoPadrao({ tipo: 'afastamento', paciente: 'Maria Silva', dias: '3', data: '2026-12-15' })).toBe(
      'Atesto que o paciente Maria Silva necessita de 3 dias de afastamento de suas atividades, a partir de 15/12/2026.'
    );
  });

  it('afastamento de 1 dia fica no singular', () => {
    expect(textoPadrao({ tipo: 'afastamento', paciente: 'Maria', dias: 1, data: '2026-12-15' })).toContain('1 dia de afastamento');
  });

  it('afastamento sem dias mostra X dias', () => {
    expect(textoPadrao({ tipo: 'afastamento', paciente: 'Maria', dias: '', data: '2026-12-15' })).toContain('necessita de X dias de afastamento');
    expect(textoPadrao({ tipo: 'afastamento', dias: '0', data: '2026-12-15' })).toContain('X dias');
  });

  it('sem paciente escolhido usa "o paciente"', () => {
    expect(textoPadrao({ tipo: 'afastamento', dias: '2', data: '2026-12-15' })).toMatch(/^Atesto que o paciente necessita/);
  });

  it('comparecimento inclui o período quando há entrada e saída', () => {
    expect(
      textoPadrao({ tipo: 'comparecimento', paciente: 'Maria', data: '2026-12-15', horaInicio: '08:00', horaFim: '09:30' })
    ).toBe('Atesto que o paciente Maria compareceu a consulta médica nesta clínica em 15/12/2026, no período das 08:00 às 09:30.');
  });

  it('comparecimento omite o período quando falta um horário', () => {
    expect(textoPadrao({ tipo: 'comparecimento', paciente: 'Maria', data: '2026-12-15', horaInicio: '08:00' })).toBe(
      'Atesto que o paciente Maria compareceu a consulta médica nesta clínica em 15/12/2026.'
    );
  });

  it('acompanhante cita o acompanhante e o paciente', () => {
    expect(
      textoPadrao({ tipo: 'acompanhante', paciente: 'Maria', acompanhante: ' José ', data: '2026-12-15', horaInicio: '08:00', horaFim: '09:00' })
    ).toBe('Atesto que José acompanhou o paciente Maria em consulta médica nesta clínica em 15/12/2026, no período das 08:00 às 09:00.');
  });

  it('acompanhante sem nome deixa um espaço para preencher', () => {
    expect(textoPadrao({ tipo: 'acompanhante', paciente: 'Maria', data: '2026-12-15' })).toContain('Atesto que ___');
  });
});

describe('datas', () => {
  it('formatarDataISO converte e protege contra valor inválido', () => {
    expect(formatarDataISO('2026-01-05')).toBe('05/01/2026');
    expect(formatarDataISO('')).toBe('___/___/______');
    expect(formatarDataISO('lixo')).toBe('___/___/______');
  });

  it('dataParaEnvio fixa meio-dia UTC para não mudar de dia no fuso do Brasil', () => {
    expect(dataParaEnvio('2026-12-15')).toBe('2026-12-15T12:00:00.000Z');
  });

  it('hojeISO devolve a data local no formato do input date', () => {
    expect(hojeISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('rótulos', () => {
  it('cobre os três tipos', () => {
    expect(ROTULO_ATESTADO).toEqual({ afastamento: 'Afastamento', comparecimento: 'Comparecimento', acompanhante: 'Acompanhante' });
    expect(TITULO_ATESTADO.comparecimento).toBe('Declaração de comparecimento');
  });
});
