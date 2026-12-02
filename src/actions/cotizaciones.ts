import { defineAction, ActionError } from 'astro:actions';
import { gestionarCotizacionHttp, registrarCotizacionCarritoHttp, registrarCotizacionHttp, presentarErrorCotizaciones } from '@/modules/cotizaciones/http';
import { actualizarCotizacionSchema, solicitudCarritoSchema, solicitudCotizacionSchema } from '@/modules/cotizaciones/schemas';

export const cotizacionesActions = {
  solicitar: defineAction({
    accept: 'form', input: solicitudCotizacionSchema,
    handler: async (input, context) => {
      try { return await registrarCotizacionHttp(context, input); }
      catch (error) { const fallo = presentarErrorCotizaciones(error); throw new ActionError({ code: fallo.status === 403 ? 'FORBIDDEN' : 'BAD_REQUEST', message: fallo.mensaje }); }
    },
  }),
  solicitarCarrito: defineAction({
    accept: 'form', input: solicitudCarritoSchema,
    handler: async (input, context) => {
      try { return await registrarCotizacionCarritoHttp(context, input); }
      catch (error) { const fallo = presentarErrorCotizaciones(error); throw new ActionError({ code: fallo.status === 403 ? 'FORBIDDEN' : 'BAD_REQUEST', message: fallo.mensaje }); }
    },
  }),
  actualizar: defineAction({
    accept: 'form', input: actualizarCotizacionSchema,
    handler: async (input, context) => {
      try { return await gestionarCotizacionHttp(context, input); }
      catch (error) { const fallo = presentarErrorCotizaciones(error); throw new ActionError({ code: fallo.status === 403 ? 'FORBIDDEN' : 'BAD_REQUEST', message: fallo.mensaje }); }
    },
  }),
};
