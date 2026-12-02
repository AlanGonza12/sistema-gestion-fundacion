import type { SupabaseClient } from '@supabase/supabase-js';

/** RF77/RF97: toda firma privada pasa por el RPC auditado dentro de Edge. */
export async function firmarDocumentoPrivado(supabase: SupabaseClient, tipo: 'evidencia' | 'legal', id: string) {
  const { data, error } = await supabase.functions.invoke('firmar-documento', { body: { tipo, id } });
  const bucket = tipo === 'evidencia' ? 'evidencias' : 'legal';
  if (error || !data || data.venceEn !== (tipo === 'evidencia' ? 300 : 60) ||
      typeof data.rutaFirmada !== 'string' || !data.rutaFirmada.startsWith(`/object/sign/${bucket}/`)) {
    throw new Error('No autorizado o archivo no disponible.');
  }
  const base = new URL(import.meta.env.PUBLIC_SUPABASE_URL);
  const signedUrl = new URL(`/storage/v1${data.rutaFirmada}`, base);
  if (signedUrl.origin !== base.origin || !signedUrl.pathname.startsWith(`/storage/v1/object/sign/${bucket}/`) ||
      !signedUrl.searchParams.get('token')) throw new Error('Firma de archivo inválida.');
  if (tipo === 'legal') signedUrl.searchParams.set('download', '');
  return { signedUrl: signedUrl.href };
}
