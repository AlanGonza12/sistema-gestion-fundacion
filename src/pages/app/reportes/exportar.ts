import type { APIRoute } from 'astro';
import {
  exportarReportePdf,
  ErrorReporteVacio,
} from '@/modules/reportes/mutations';
import { filtrosReporteSchema } from '@/modules/reportes/schemas';
import { hoyEnPais } from '@/lib/fechas';
import { listarCatalogo } from '@/modules/indicadores/queries';

function indicadoresIdsValidos(
  ids: readonly string[] | undefined,
  catalogo: readonly { id: string }[],
): boolean {
  const permitidos = new Set(catalogo.map((indicador) => indicador.id));
  return !ids || ids.every((id) => permitidos.has(id));
}

export const prerender = false;

function extraerFiltros(
  searchParams: URLSearchParams,
  body?: Record<string, unknown>,
  paisActivoId?: string | null,
  paises: App.Locals['paises'] = [],
) {
  // Unificación del significado del territorio / país:
  // - Si el parámetro paisId NO está presente, toma el país activo por defecto.
  // - Si el parámetro paisId está presente pero vacío (''), significa "Todos los países autorizados" (null).
  // - Si viene con un ID, se filtra por dicho ID.
  const tieneParamPais = (body && 'paisId' in body) || searchParams.has('paisId');
  const valorPais = body && 'paisId' in body ? body.paisId : searchParams.get('paisId');
  const paisId = tieneParamPais
    ? (typeof valorPais === 'string' ? valorPais.trim() || null : valorPais)
    : paisActivoId ?? null;
  const anioActual = hoyEnPais(paises, typeof paisId === 'string' ? paisId : '').slice(0, 4);
  const fechaInicio = body?.fechaInicio ?? searchParams.get('fechaInicio') ?? `${anioActual}-01-01`;
  const fechaTermino = body?.fechaTermino ?? searchParams.get('fechaTermino') ?? `${anioActual}-12-31`;

  const organizacionId = ((body?.organizacionId as string) ?? searchParams.get('organizacionId')) || null;
  const programaId = ((body?.programaId as string) ?? searchParams.get('programaId')) || null;

  return {
    fechaInicio,
    fechaTermino,
    paisId,
    organizacionId,
    programaId,
    indicadoresIds: body && 'indicadoresIds' in body
      ? body.indicadoresIds
      : searchParams.getAll('indicadoresIds'),
  };
}

export const GET: APIRoute = async ({ locals, url, redirect }) => {
  const { user, supabase, rol, paisActivoId } = locals;
  if (!user) {
    return redirect(`/login?redirect=${encodeURIComponent(url.pathname + url.search)}`);
  }

  const rawFiltros = extraerFiltros(url.searchParams, undefined, paisActivoId, locals.paises);
  const tipo = url.searchParams.get('tipo') === 'externo' ? 'externo' : 'interno';

  const parseResult = filtrosReporteSchema.safeParse(rawFiltros);
  if (!parseResult.success) {
    return new Response(
      JSON.stringify({
        error: 'FILTROS_INVALIDOS',
        mensaje: parseResult.error.issues[0]?.message ?? 'Filtros inválidos',
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    if (parseResult.data.indicadoresIds?.length && !indicadoresIdsValidos(
      parseResult.data.indicadoresIds, await listarCatalogo(supabase),
    )) {
      return new Response(JSON.stringify({ error: 'FILTROS_INVALIDOS', mensaje: 'Selecciona indicadores del catálogo autorizado.' }), {
        status: 400, headers: { 'Content-Type': 'application/json' },
      });
    }
    const { pdfBytes } = await exportarReportePdf(supabase, parseResult.data, {
      tipo,
      rol,
    });

    const nombreArchivo = `reporte-${tipo}-${parseResult.data.fechaInicio}-${parseResult.data.fechaTermino}.pdf`;

    return new Response(pdfBytes.buffer as ArrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${nombreArchivo}"`,
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    });
  } catch (error) {
    if (error instanceof ErrorReporteVacio) {
      return new Response(
        JSON.stringify({
          error: 'PERIODO_VACIO',
          message: error.message,
        }),
        { status: 422, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const mensaje = error instanceof Error ? error.message : 'Error desconocido al exportar PDF';
    return new Response(
      JSON.stringify({
        error: 'ERROR_EXPORTACION',
        message: mensaje,
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};

export const POST: APIRoute = async ({ locals, request, url }) => {
  const { user, supabase, rol, paisActivoId } = locals;
  if (!user) {
    return new Response('No autorizado', { status: 401 });
  }

  let body: Record<string, unknown> = {};
  try {
    const contentType = request.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      const contenido: unknown = await request.json();
      if (!contenido || typeof contenido !== 'object' || Array.isArray(contenido)) {
        throw new Error('El cuerpo debe ser un objeto.');
      }
      body = contenido as Record<string, unknown>;
    } else if (contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      body = Object.fromEntries(formData.entries());
      // Object.fromEntries conserva solo el último valor de un select múltiple.
      body.indicadoresIds = formData.getAll('indicadoresIds');
    }
  } catch {
    return new Response(JSON.stringify({ error: 'FILTROS_INVALIDOS', mensaje: 'Cuerpo de solicitud inválido.' }), {
      status: 400, headers: { 'Content-Type': 'application/json' },
    });
  }

  const rawFiltros = extraerFiltros(url.searchParams, body, paisActivoId, locals.paises);
  const tipo = (body.tipo ?? url.searchParams.get('tipo')) === 'externo' ? 'externo' : 'interno';

  const parseResult = filtrosReporteSchema.safeParse(rawFiltros);
  if (!parseResult.success) {
    return new Response(
      JSON.stringify({
        error: 'FILTROS_INVALIDOS',
        mensaje: parseResult.error.issues[0]?.message ?? 'Filtros inválidos',
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    if (parseResult.data.indicadoresIds?.length && !indicadoresIdsValidos(
      parseResult.data.indicadoresIds, await listarCatalogo(supabase),
    )) {
      return new Response(JSON.stringify({ error: 'FILTROS_INVALIDOS', mensaje: 'Selecciona indicadores del catálogo autorizado.' }), {
        status: 400, headers: { 'Content-Type': 'application/json' },
      });
    }
    const { pdfBytes } = await exportarReportePdf(supabase, parseResult.data, {
      tipo,
      rol,
    });

    const nombreArchivo = `reporte-${tipo}-${parseResult.data.fechaInicio}-${parseResult.data.fechaTermino}.pdf`;

    return new Response(pdfBytes.buffer as ArrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${nombreArchivo}"`,
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    });
  } catch (error) {
    if (error instanceof ErrorReporteVacio) {
      return new Response(
        JSON.stringify({
          error: 'PERIODO_VACIO',
          message: error.message,
        }),
        { status: 422, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const mensaje = error instanceof Error ? error.message : 'Error desconocido al exportar PDF';
    return new Response(
      JSON.stringify({
        error: 'ERROR_EXPORTACION',
        message: mensaje,
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
