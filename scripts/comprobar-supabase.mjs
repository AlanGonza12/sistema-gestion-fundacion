// Comprueba una consulta real sin abrir políticas ni usar service_role.
// Una respuesta vacía es válida: la consulta respeta la RLS del rol anónimo.
const rawUrl = process.env.PUBLIC_SUPABASE_URL;
const key = process.env.PUBLIC_SUPABASE_ANON_KEY;
if (!rawUrl) {
  throw new Error('Falta configurar PUBLIC_SUPABASE_URL.');
}
const base = new URL(rawUrl);
if (base.protocol !== 'https:' && base.protocol !== 'http:') {
  throw new Error('PUBLIC_SUPABASE_URL debe usar protocolo http o https.');
}
if (process.env.SUPABASE_PROJECT_REF && base.hostname !== `${process.env.SUPABASE_PROJECT_REF}.supabase.co`) {
  throw new Error(`El destino debe corresponder al proyecto ${process.env.SUPABASE_PROJECT_REF}.supabase.co.`);
}
if (!key) throw new Error('Falta configurar PUBLIC_SUPABASE_ANON_KEY.');

const url = new URL('/rest/v1/paises?select=id&limit=1', base);
const response = await fetch(url, {
  headers: { apikey: key, Accept: 'application/json' },
  signal: AbortSignal.timeout(20_000),
});
if (!response.ok) throw new Error(`La consulta de Supabase respondió HTTP ${response.status}.`);
if (!Array.isArray(await response.json())) throw new Error('Respuesta inesperada de Supabase.');
console.log('Consulta de base de datos completada.');
