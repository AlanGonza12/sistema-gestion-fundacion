/// <reference types="astro/client" />

import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { Database } from './types/database.types';
import type { Rol } from './lib/constants';
import type { PaisConsultable } from './modules/paises/contexto';

declare global {
  namespace App {
    interface Locals {
      /** Cliente Supabase ligado a las cookies de la peticion actual. */
      supabase: SupabaseClient<Database>;
      /** Usuario autenticado, o null si la sesion es anonima. */
      user: User | null;
      /** La verificación falló temporalmente; no equivale a una sesión denegada. */
      sesionNoDisponible?: boolean;
      /** Rol del usuario. null cuando no hay sesion. */
      rol: Rol | null;
      /** Pais asignado al Operador Territorial. null para Administrador. */
      paisId: string | null;
      /** Pais que segmenta la vista actual, validado contra permisos vigentes. */
      paisActivoId: string | null;
      /** Paises del selector: todos los activos, marcados segun la escritura (RF18). */
      paises: PaisConsultable[];
    }
  }
}

interface ImportMetaEnv {
  readonly PUBLIC_SUPABASE_URL: string;
  readonly PUBLIC_SUPABASE_ANON_KEY: string;
  readonly SUPABASE_SERVICE_ROLE_KEY: string;
  readonly RESEND_API_KEY: string;
  readonly EMAIL_FROM: string;
  readonly PUBLIC_SITE_URL: string;
  readonly COTIZACIONES_DESTINATARIOS: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

export {};
