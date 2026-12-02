/**
 * Clases compartidas por los formularios de administración y gestión.
 *
 * El sistema usa superficies blancas con bordes algo más definidos, radios
 * amplios y sombras suaves para mantener la jerarquía visual del prototipo.
 */
export const INPUT =
  'touch-target mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-base text-texto shadow-[0_6px_18px_rgba(15,23,42,0.05)] outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-paleta-verde focus:ring-2 focus:ring-paleta-verde/10';

export const BOTON_PRIMARIO =
  'touch-target rounded-xl bg-paleta-verde px-4 py-2 text-sm font-semibold text-white shadow-[0_5px_14px_rgba(25,157,107,0.18)] transition hover:bg-[#158a5e] disabled:cursor-not-allowed disabled:opacity-60';

export const BOTON_SECUNDARIO =
  'touch-target rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-[#423c76] shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60';

export const BOTON_PELIGRO =
  'touch-target rounded-xl border border-urgencia-rojo bg-white px-3.5 py-2 text-sm font-semibold text-urgencia-rojo transition hover:bg-urgencia-rojo-fondo disabled:cursor-not-allowed disabled:opacity-60';

export const MENSAJE_OK = 'text-sm font-medium text-urgencia-verde';
export const MENSAJE_ERROR = 'text-sm font-medium text-urgencia-rojo';

export type EstadoEnvio = 'idle' | 'loading' | 'success' | 'error';
