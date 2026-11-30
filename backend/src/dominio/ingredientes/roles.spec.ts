import { enRangoMeses, textoRangoMeses } from './temporada';

describe('Rangos de meses de registros de temporada y vedas', () => {
  it('reconoce meses dentro de un rango normal (marzo a mayo)', () => {
    expect(enRangoMeses(3, 5, 2)).toBe(true);   // marzo
    expect(enRangoMeses(3, 5, 4)).toBe(true);   // mayo
    expect(enRangoMeses(3, 5, 5)).toBe(false);  // junio
  });

  it('acepta rangos que cruzan el año (noviembre a febrero)', () => {
    expect(enRangoMeses(11, 2, 11)).toBe(true); // diciembre
    expect(enRangoMeses(11, 2, 0)).toBe(true);  // enero
    expect(enRangoMeses(11, 2, 5)).toBe(false); // junio
  });

  it('describe el rango con palabras', () => {
    expect(textoRangoMeses(3, 5)).toBe('Marzo a mayo');
    expect(textoRangoMeses(8, 8)).toBe('Agosto');
    expect(textoRangoMeses(11, 2)).toBe('Noviembre a febrero');
    expect(textoRangoMeses(1, 12)).toBe('Todo el año');
    expect(textoRangoMeses(4, 3)).toBe('Todo el año');
  });
});
