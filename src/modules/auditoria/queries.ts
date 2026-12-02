import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { filtrosAuditoriaSchema, registroAuditoriaSchema, type FiltrosAuditoria } from './schemas';

type Cliente = SupabaseClient<Database>;
const TAMANO_PAGINA = 25;

export async function listarAuditoria(cliente: SupabaseClient<Database>, entrada: FiltrosAuditoria) {
  const filtros = filtrosAuditoriaSchema.parse(entrada);
  // Auditoría conserva IDs sin FK para no depender de que exista el registro de origen.
  // Consultar con el cliente de la sesión mantiene RLS en las tres tablas.
  let consulta = cliente.from('auditoria').select('id,usuario_id,rol,operacion,tabla,registro_id,pais_id,datos_anteriores,datos_nuevos,ip,creado_en');
  if (filtros.usuarioId) consulta = consulta.eq('usuario_id', filtros.usuarioId);
  if (filtros.paisId) consulta = consulta.eq('pais_id', filtros.paisId);
  if (filtros.operacion) consulta = consulta.ilike('operacion', filtros.operacion);
  if (filtros.tabla) consulta = consulta.ilike('tabla', filtros.tabla);
  if (filtros.registroId) consulta = consulta.eq('registro_id', filtros.registroId);
  if (filtros.desde) consulta = consulta.gte('creado_en', `${filtros.desde}T00:00:00.000Z`);
  if (filtros.hasta) consulta = consulta.lt('creado_en', fechaHastaExclusiva(filtros.hasta));
  const desde = (filtros.pagina - 1) * TAMANO_PAGINA;
  // El rango es inclusivo. Una fila adicional permite saber si hay otra página.
  const { data, error } = await consulta.order('creado_en', { ascending: false }).order('id', { ascending: false }).range(desde, desde + TAMANO_PAGINA);
  if (error) throw new Error('No se pudo cargar el historial de auditoría. Intenta nuevamente.');
  const filas = (data ?? []).slice(0, TAMANO_PAGINA);
  const usuariosIds = [...new Set(filas.flatMap((row) => row.usuario_id ? [row.usuario_id] : []))];
  const paisesIds = [...new Set(filas.flatMap((row) => row.pais_id ? [row.pais_id] : []))];
  // No filtrar por activo, cobertura ni país consultado hoy: es un historial.
  const [usuarios, paises] = await Promise.all([
    usuariosIds.length ? cliente.from('perfiles').select('id,nombre,correo').in('id', usuariosIds) : { data: [], error: null },
    paisesIds.length ? cliente.from('paises').select('id,codigo,nombre').in('id', paisesIds) : { data: [], error: null },
  ]);
  if (usuarios.error || paises.error) throw new Error('No se pudieron cargar las referencias del historial. Intenta nuevamente.');
  const usuarioPorId = new Map((usuarios.data ?? []).map((usuario) => [usuario.id, usuario]));
  const paisPorId = new Map((paises.data ?? []).map((pais) => [pais.id, pais]));
  const registros = filas.map((row) => registroAuditoriaSchema.parse({
    id: row.id, usuarioId: row.usuario_id, usuarioNombre: usuarioPorId.get(row.usuario_id ?? '')?.nombre ?? null, usuarioCorreo: usuarioPorId.get(row.usuario_id ?? '')?.correo ?? null,
    rol: row.rol, operacion: row.operacion, tabla: row.tabla, registroId: row.registro_id, paisId: row.pais_id,
    paisCodigo: paisPorId.get(row.pais_id ?? '')?.codigo ?? null, paisNombre: paisPorId.get(row.pais_id ?? '')?.nombre ?? null, datosAnteriores: row.datos_anteriores,
    datosNuevos: row.datos_nuevos, ip: typeof row.ip === 'string' ? row.ip : null, creadoEn: row.creado_en,
  }));
  return { registros, hayMas: (data?.length ?? 0) > TAMANO_PAGINA };
}

export function fechaHastaExclusiva(hasta: string) {
  const limite = new Date(`${hasta}T00:00:00.000Z`);
  limite.setUTCDate(limite.getUTCDate() + 1);
  return limite.toISOString();
}

export async function listarUsuariosAuditoria(cliente: Cliente) {
  const { data, error } = await cliente.from('perfiles').select('id,nombre,correo').order('nombre');
  if (error) throw new Error('No se pudo cargar la lista de usuarios del historial.');
  return data ?? [];
}

export async function listarPaisesAuditoria(cliente: Cliente) {
  const { data, error } = await cliente.from('paises').select('id,codigo,nombre').order('nombre');
  if (error) throw new Error('No se pudo cargar la lista de países del historial.');
  return data ?? [];
}
