import { crearHandler } from './handler.ts';
declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (request: Request) => Promise<Response>): void };

// S6-T09/RF97: solo Edge usa la clave de servicio; el permiso se verifica
// siempre con Auth y el RPC auditado, bajo el JWT del usuario solicitante.
Deno.serve(crearHandler({ url: Deno.env.get('SUPABASE_URL'), anonKey: Deno.env.get('SUPABASE_ANON_KEY'),
  serviceKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') }));
