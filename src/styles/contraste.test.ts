import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Verificacion automatizada de contraste (RNF34).
 *
 * WCAG 2.1 nivel AA exige una razon de al menos 4,5:1 entre texto normal y
 * su fondo. Esta prueba lee los tokens de globals.css y comprueba cada par
 * texto/fondo que la interfaz usa. Si el Manual de Marca trae un color que
 * no cumple, la prueba falla antes de que llegue a pantalla.
 *
 * La formula es la de la especificacion: luminancia relativa con
 * linealizacion sRGB, y razon (L1 + 0,05) / (L2 + 0,05).
 */

const css = readFileSync(fileURLToPath(new URL('./globals.css', import.meta.url)), 'utf-8');

function token(nombre: string): string {
  const m = css.match(new RegExp(`--${nombre}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`Token --${nombre} no encontrado en globals.css`);
  return m[1];
}

function luminancia(hex: string): number {
  const canal = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

export function razonContraste(a: string, b: string): number {
  const la = luminancia(a);
  const lb = luminancia(b);
  const [claro, oscuro] = la > lb ? [la, lb] : [lb, la];
  return (claro + 0.05) / (oscuro + 0.05);
}

const AA_TEXTO_NORMAL = 4.5;

/** Pares texto/fondo que la interfaz usa. Se agregan aqui a medida que aparecen. */
const pares: [texto: string, fondo: string, uso: string][] = [
  ['color-texto', 'color-superficie', 'texto principal sobre tarjetas'],
  ['color-texto', 'color-fondo', 'texto principal sobre fondo de pagina'],
  ['color-texto-secundario', 'color-superficie', 'texto secundario sobre tarjetas'],
  ['color-texto-secundario', 'color-fondo', 'texto secundario sobre fondo de pagina'],
  ['color-texto-invertido', 'color-marca-primario', 'texto de boton primario'],
  ['color-texto-invertido', 'color-marca-primario-hover', 'texto de boton primario en hover'],
  ['color-texto-invertido', 'color-verde-accesible', 'texto de controles verdes'],
  ['color-texto-invertido', 'color-verde-accesible-hover', 'texto de controles verdes en hover'],
  ['color-verde-accesible', 'color-superficie', 'texto y enlaces verdes sobre tarjetas'],
  ['color-verde-accesible', 'color-fondo', 'texto y enlaces verdes sobre fondo de pagina'],
  ['color-texto-invertido', 'color-marca-secundario', 'texto sobre navegacion'],
  ['color-marca-primario', 'color-superficie', 'enlaces sobre tarjetas'],
  ['color-marca-secundario', 'color-marca-primario-suave', 'texto en chips resaltados'],
  ['color-urgencia-verde', 'color-urgencia-verde-fondo', 'etiqueta de urgencia verde'],
  ['color-urgencia-amarillo', 'color-urgencia-amarillo-fondo', 'etiqueta de urgencia amarilla'],
  ['color-urgencia-rojo', 'color-urgencia-rojo-fondo', 'etiqueta de urgencia roja'],
  ['color-estado-no-iniciada', 'color-superficie', 'estado No iniciada'],
  ['color-estado-en-desarrollo', 'color-superficie', 'estado En desarrollo'],
  ['color-estado-cumplida', 'color-superficie', 'estado Cumplida'],
  ['color-estado-cancelada', 'color-superficie', 'estado Cancelada'],
  // Shell y formularios de la Fase 1.
  ['color-texto', 'color-marca-primario-suave', 'aviso de pais en solo consulta'],
  ['color-marca-primario', 'color-marca-primario-suave', 'entrada activa del menu movil y etiqueta primaria'],
  ['color-marca-primario', 'color-fondo', 'enlaces sobre fondo de pagina'],
  ['color-urgencia-rojo', 'color-superficie', 'mensaje de error bajo un campo'],
  ['color-texto-secundario', 'color-marca-primario-suave', 'texto secundario en avisos'],
  // S4-T10: encabezados y botones de recuperacion del Dashboard (RNF34).
  ['color-urgencia-rojo', 'color-fondo', 'titulo del listado de acciones vencidas'],
  ['color-texto-invertido', 'color-urgencia-rojo', 'boton Reintentar en tarjetas y seguimiento'],
];

/**
 * WCAG 2.1, criterio 1.4.11: los limites de un control (el borde de un
 * campo) y los indicadores de foco necesitan 3:1 contra lo que los rodea.
 * Sin esto, en terreno y a pleno sol no se distingue donde escribir.
 */
const AA_NO_TEXTO = 3;
const paresNoTexto: [elemento: string, fondo: string, uso: string][] = [
  ['color-borde', 'color-superficie', 'borde de campos y selectores'],
  ['color-borde', 'color-fondo', 'borde de campos sobre fondo de pagina'],
  ['color-marca-primario', 'color-superficie', 'anillo de foco'],
];

describe('contraste WCAG 2.1 AA (RNF34)', () => {
  it.each(pares)('%s sobre %s (%s) alcanza 4,5:1', (texto, fondo, _uso) => {
    const razon = razonContraste(token(texto), token(fondo));
    expect(razon, `${texto} sobre ${fondo}: ${razon.toFixed(2)}:1`).toBeGreaterThanOrEqual(AA_TEXTO_NORMAL);
  });

  it.each(paresNoTexto)('%s sobre %s (%s) alcanza 3:1', (elemento, fondo, _uso) => {
    const razon = razonContraste(token(elemento), token(fondo));
    expect(razon, `${elemento} sobre ${fondo}: ${razon.toFixed(2)}:1`).toBeGreaterThanOrEqual(AA_NO_TEXTO);
  });

  it('la formula reproduce los valores de referencia de la especificacion', () => {
    expect(razonContraste('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(razonContraste('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
    expect(razonContraste('#777777', '#ffffff')).toBeCloseTo(4.48, 1);
  });
});
