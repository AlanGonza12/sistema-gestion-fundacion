declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Promise<Response>): void;
};
export {};

const MENSAJE = 'No pudimos iniciar sesion con esos datos.';
const JSON_HEADERS = { 'Content-Type': 'application/json' };

function respuestaInvalida(status = 401) {
  return new Response(JSON.stringify({ error: MENSAJE }), {
    status,
    headers: JSON_HEADERS,
  });
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });

  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anonKey || !serviceKey) return respuestaInvalida(503);

  let input: { email?: unknown; password?: unknown } | null;
  try {
    input = await request.json();
  } catch {
    return respuestaInvalida();
  }

  const email = typeof input?.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = input?.password;
  if (!email || typeof password !== 'string' || !password) return respuestaInvalida();

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null;
  const userAgent = request.headers.get('user-agent');
  const serviceHeaders = {
    ...JSON_HEADERS,
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
  };

  const rpc = async (name: string, body: Record<string, unknown>) => {
    const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: serviceHeaders,
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`RPC ${name}: ${response.status}`);
    const responseBody = await response.text();
    return responseBody ? JSON.parse(responseBody) : null;
  };

  try {
    const estado = await rpc('estado_bloqueo_login', { p_correo: email });
    const bloqueo = Array.isArray(estado) ? estado[0]?.bloqueado_hasta : estado?.bloqueado_hasta;
    if (bloqueo && new Date(bloqueo) > new Date()) return respuestaInvalida();

    const authResponse = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { ...JSON_HEADERS, apikey: anonKey },
      body: JSON.stringify({ email, password }),
    });

    if (!authResponse.ok) {
      await rpc('registrar_login_fallido', {
        p_correo: email,
        p_ip: ip,
        p_user_agent: userAgent,
      });
      return respuestaInvalida();
    }

    const session = await authResponse.json();
    const profileResponse = await fetch(
      `${url}/rest/v1/perfiles?id=eq.${encodeURIComponent(session.user.id)}&select=id,activo`,
      { headers: serviceHeaders }
    );
    if (!profileResponse.ok) throw new Error('No se pudo verificar el perfil');
    const perfiles = await profileResponse.json();
    if (perfiles.length !== 1 || !perfiles[0].activo) return respuestaInvalida();

    await rpc('registrar_login_exitoso', {
      p_correo: email,
      p_user_id: session.user.id,
      p_ip: ip,
      p_user_agent: userAgent,
    });

    return new Response(JSON.stringify({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    }), { headers: JSON_HEADERS });
  } catch (error) {
    console.error('[auth-login]', error);
    return respuestaInvalida(503);
  }
});
