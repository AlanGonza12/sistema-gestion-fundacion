
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "accesos_invitado": {
                  Row: {
                    "creado_en": string,"emision_id": string,"enviado_en": string | null,"estado_envio": string,"id": string,"ip_primer_uso": unknown,"primer_uso": string | null,"proveedor_id": string | null,"revocado_en": string | null,"sesion_hash": string | null,"solicitud_id": string,"token_hash": string,"vencimiento": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"emision_id"?: string,"enviado_en"?: string | null,"estado_envio"?: string,"id"?: string,"ip_primer_uso"?: unknown,"primer_uso"?: string | null,"proveedor_id"?: string | null,"revocado_en"?: string | null,"sesion_hash"?: string | null,"solicitud_id": string,"token_hash": string,"vencimiento"?: string | null
                  }
                  Update: {
                    "creado_en"?: string,"emision_id"?: string,"enviado_en"?: string | null,"estado_envio"?: string,"id"?: string,"ip_primer_uso"?: unknown,"primer_uso"?: string | null,"proveedor_id"?: string | null,"revocado_en"?: string | null,"sesion_hash"?: string | null,"solicitud_id"?: string,"token_hash"?: string,"vencimiento"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "accesos_invitado_solicitud_id_fkey"
      columns: ["solicitud_id"]
isOneToOne: false
      referencedRelation: "solicitudes_invitado"
      referencedColumns: ["id"]
    }
                  ]
                },"accion_indicador": {
                  Row: {
                    "accion_id": string,"indicador_id": string,"meta": number,"resultado": number | null,"resultado_en": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accion_id": string,"indicador_id": string,"meta": number,"resultado"?: number | null,"resultado_en"?: string | null
                  }
                  Update: {
                    "accion_id"?: string,"indicador_id"?: string,"meta"?: number,"resultado"?: number | null,"resultado_en"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "accion_indicador_accion_id_fkey"
      columns: ["accion_id"]
isOneToOne: false
      referencedRelation: "acciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "accion_indicador_indicador_id_fkey"
      columns: ["indicador_id"]
isOneToOne: false
      referencedRelation: "indicadores"
      referencedColumns: ["id"]
    }
                  ]
                },"acciones": {
                  Row: {
                    "actualizado_en": string,"creado_en": string,"eliminado_en": string | null,"estado": Database["public"]['Enums']["estado_accion"],"fecha_inicio": string,"fecha_termino": string,"id": string,"linea_accion_id": string | null,"motivo_cancelacion": string | null,"nombre": string,"pais_id": string,"plan_id": string,"responsable_id": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"creado_en"?: string,"eliminado_en"?: string | null,"estado"?: Database["public"]['Enums']["estado_accion"],"fecha_inicio": string,"fecha_termino": string,"id"?: string,"linea_accion_id"?: string | null,"motivo_cancelacion"?: string | null,"nombre": string,"pais_id": string,"plan_id": string,"responsable_id": string,"version"?: number
                  }
                  Update: {
                    "actualizado_en"?: string,"creado_en"?: string,"eliminado_en"?: string | null,"estado"?: Database["public"]['Enums']["estado_accion"],"fecha_inicio"?: string,"fecha_termino"?: string,"id"?: string,"linea_accion_id"?: string | null,"motivo_cancelacion"?: string | null,"nombre"?: string,"pais_id"?: string,"plan_id"?: string,"responsable_id"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "acciones_linea_accion_fkey"
      columns: ["linea_accion_id"]
isOneToOne: false
      referencedRelation: "lineas_accion"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "acciones_pais_id_fkey"
      columns: ["pais_id"]
isOneToOne: false
      referencedRelation: "paises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "acciones_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "planes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "acciones_responsable_id_fkey"
      columns: ["responsable_id"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"acta_asistentes": {
                  Row: {
                    "acta_id": string,"creado_en": string,"id": string,"nombre_externo": string | null,"perfil_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "acta_id": string,"creado_en"?: string,"id"?: string,"nombre_externo"?: string | null,"perfil_id"?: string | null
                  }
                  Update: {
                    "acta_id"?: string,"creado_en"?: string,"id"?: string,"nombre_externo"?: string | null,"perfil_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "acta_asistentes_acta_id_fkey"
      columns: ["acta_id"]
isOneToOne: false
      referencedRelation: "actas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "acta_asistentes_perfil_id_fkey"
      columns: ["perfil_id"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"actas": {
                  Row: {
                    "accion_id": string | null,"actualizado_en": string,"creada_por": string | null,"creado_en": string,"eliminado_en": string | null,"fecha": string,"id": string,"notas": string | null,"objetivo": string,"pais_id": string,"plan_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accion_id"?: string | null,"actualizado_en"?: string,"creada_por"?: string | null,"creado_en"?: string,"eliminado_en"?: string | null,"fecha": string,"id"?: string,"notas"?: string | null,"objetivo": string,"pais_id": string,"plan_id": string
                  }
                  Update: {
                    "accion_id"?: string | null,"actualizado_en"?: string,"creada_por"?: string | null,"creado_en"?: string,"eliminado_en"?: string | null,"fecha"?: string,"id"?: string,"notas"?: string | null,"objetivo"?: string,"pais_id"?: string,"plan_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "actas_accion_id_fkey"
      columns: ["accion_id"]
isOneToOne: false
      referencedRelation: "acciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "actas_creada_por_fkey"
      columns: ["creada_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "actas_pais_id_fkey"
      columns: ["pais_id"]
isOneToOne: false
      referencedRelation: "paises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "actas_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "planes"
      referencedColumns: ["id"]
    }
                  ]
                },"auditoria": {
                  Row: {
                    "creado_en": string,"datos_anteriores": Json | null,"datos_nuevos": Json | null,"id": string,"ip": unknown,"operacion": string,"pais_id": string | null,"registro_id": string | null,"rol": Database["public"]['Enums']["rol_usuario"] | null,"tabla": string,"usuario_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"datos_anteriores"?: Json | null,"datos_nuevos"?: Json | null,"id"?: string,"ip"?: unknown,"operacion": string,"pais_id"?: string | null,"registro_id"?: string | null,"rol"?: Database["public"]['Enums']["rol_usuario"] | null,"tabla": string,"usuario_id"?: string | null
                  }
                  Update: {
                    "creado_en"?: string,"datos_anteriores"?: Json | null,"datos_nuevos"?: Json | null,"id"?: string,"ip"?: unknown,"operacion"?: string,"pais_id"?: string | null,"registro_id"?: string | null,"rol"?: Database["public"]['Enums']["rol_usuario"] | null,"tabla"?: string,"usuario_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"cobertura_temporal": {
                  Row: {
                    "coordinador_id": string,"creado_en": string,"desde": string,"hasta": string,"hasta_anterior": string | null,"id": string,"motivo": string,"otorgada_por": string,"pais_id": string,"revocada_en": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "coordinador_id": string,"creado_en"?: string,"desde": string,"hasta": string,"hasta_anterior"?: string | null,"id"?: string,"motivo": string,"otorgada_por": string,"pais_id": string,"revocada_en"?: string | null
                  }
                  Update: {
                    "coordinador_id"?: string,"creado_en"?: string,"desde"?: string,"hasta"?: string,"hasta_anterior"?: string | null,"id"?: string,"motivo"?: string,"otorgada_por"?: string,"pais_id"?: string,"revocada_en"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cobertura_temporal_coordinador_id_fkey"
      columns: ["coordinador_id"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cobertura_temporal_otorgada_por_fkey"
      columns: ["otorgada_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cobertura_temporal_pais_id_fkey"
      columns: ["pais_id"]
isOneToOne: false
      referencedRelation: "paises"
      referencedColumns: ["id"]
    }
                  ]
                },"compromisos": {
                  Row: {
                    "accion_id": string | null,"acta_id": string | null,"actualizado_en": string,"contacto": string,"creado_en": string,"descripcion": string,"eliminado_en": string | null,"estado": Database["public"]['Enums']["estado_compromiso"],"fecha_limite": string,"id": string,"pais_id": string,"responsable": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "accion_id"?: string | null,"acta_id"?: string | null,"actualizado_en"?: string,"contacto": string,"creado_en"?: string,"descripcion": string,"eliminado_en"?: string | null,"estado"?: Database["public"]['Enums']["estado_compromiso"],"fecha_limite": string,"id"?: string,"pais_id": string,"responsable": string,"version"?: number
                  }
                  Update: {
                    "accion_id"?: string | null,"acta_id"?: string | null,"actualizado_en"?: string,"contacto"?: string,"creado_en"?: string,"descripcion"?: string,"eliminado_en"?: string | null,"estado"?: Database["public"]['Enums']["estado_compromiso"],"fecha_limite"?: string,"id"?: string,"pais_id"?: string,"responsable"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "compromisos_accion_id_fkey"
      columns: ["accion_id"]
isOneToOne: false
      referencedRelation: "acciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "compromisos_acta_id_fkey"
      columns: ["acta_id"]
isOneToOne: false
      referencedRelation: "actas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "compromisos_pais_id_fkey"
      columns: ["pais_id"]
isOneToOne: false
      referencedRelation: "paises"
      referencedColumns: ["id"]
    }
                  ]
                },"consentimientos": {
                  Row: {
                    "creado_en": string,"declaracion": string,"declarado_por": string,"evidencia_id": string,"id": string,"incluye_menores": boolean,"revocado_en": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"declaracion": string,"declarado_por": string,"evidencia_id": string,"id"?: string,"incluye_menores"?: boolean,"revocado_en"?: string | null
                  }
                  Update: {
                    "creado_en"?: string,"declaracion"?: string,"declarado_por"?: string,"evidencia_id"?: string,"id"?: string,"incluye_menores"?: boolean,"revocado_en"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "consentimientos_declarado_por_fkey"
      columns: ["declarado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "consentimientos_evidencia_id_fkey"
      columns: ["evidencia_id"]
isOneToOne: true
      referencedRelation: "evidencias"
      referencedColumns: ["id"]
    }
                  ]
                },"diagnostico_versiones": {
                  Row: {
                    "creado_en": string,"creado_por": string | null,"datos": NonNullable<Json>,"diagnostico_id": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"creado_por"?: string | null,"datos": NonNullable<Json>,"diagnostico_id": string,"id"?: string
                  }
                  Update: {
                    "creado_en"?: string,"creado_por"?: string | null,"datos"?: NonNullable<Json>,"diagnostico_id"?: string,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "diagnostico_versiones_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diagnostico_versiones_diagnostico_id_fkey"
      columns: ["diagnostico_id"]
isOneToOne: false
      referencedRelation: "diagnosticos"
      referencedColumns: ["id"]
    }
                  ]
                },"diagnosticos": {
                  Row: {
                    "actualizado_en": string,"actualizado_por": string | null,"creado_en": string,"danos_detectados": string | null,"eliminado_en": string | null,"espacio_fisico": boolean,"espacios_disponibles": string | null,"id": string,"infraestructura": string | null,"mision": string | null,"necesidades_prioritarias": string | null,"observaciones": string | null,"organizacion_id": string,"pais_id": string,"periodicidad": Database["public"]['Enums']["periodicidad"] | null,"raciones": number | null,"recursos_existentes": string | null,"vision": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"actualizado_por"?: string | null,"creado_en"?: string,"danos_detectados"?: string | null,"eliminado_en"?: string | null,"espacio_fisico": boolean,"espacios_disponibles"?: string | null,"id"?: string,"infraestructura"?: string | null,"mision"?: string | null,"necesidades_prioritarias"?: string | null,"observaciones"?: string | null,"organizacion_id": string,"pais_id": string,"periodicidad"?: Database["public"]['Enums']["periodicidad"] | null,"raciones"?: number | null,"recursos_existentes"?: string | null,"vision"?: string | null
                  }
                  Update: {
                    "actualizado_en"?: string,"actualizado_por"?: string | null,"creado_en"?: string,"danos_detectados"?: string | null,"eliminado_en"?: string | null,"espacio_fisico"?: boolean,"espacios_disponibles"?: string | null,"id"?: string,"infraestructura"?: string | null,"mision"?: string | null,"necesidades_prioritarias"?: string | null,"observaciones"?: string | null,"organizacion_id"?: string,"pais_id"?: string,"periodicidad"?: Database["public"]['Enums']["periodicidad"] | null,"raciones"?: number | null,"recursos_existentes"?: string | null,"vision"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "diagnosticos_actualizado_por_fkey"
      columns: ["actualizado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diagnosticos_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: true
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diagnosticos_pais_id_fkey"
      columns: ["pais_id"]
isOneToOne: false
      referencedRelation: "paises"
      referencedColumns: ["id"]
    }
                  ]
                },"documentos_legales": {
                  Row: {
                    "actualizado_en": string,"creado_en": string,"eliminado_en": string | null,"estado": Database["public"]['Enums']["estado_documento"],"expediente_id": string,"id": string,"ruta_storage": string | null,"subido_por": string | null,"tipo": Database["public"]['Enums']["tipo_documento_legal"]
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"creado_en"?: string,"eliminado_en"?: string | null,"estado"?: Database["public"]['Enums']["estado_documento"],"expediente_id": string,"id"?: string,"ruta_storage"?: string | null,"subido_por"?: string | null,"tipo": Database["public"]['Enums']["tipo_documento_legal"]
                  }
                  Update: {
                    "actualizado_en"?: string,"creado_en"?: string,"eliminado_en"?: string | null,"estado"?: Database["public"]['Enums']["estado_documento"],"expediente_id"?: string,"id"?: string,"ruta_storage"?: string | null,"subido_por"?: string | null,"tipo"?: Database["public"]['Enums']["tipo_documento_legal"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "documentos_legales_expediente_id_fkey"
      columns: ["expediente_id"]
isOneToOne: false
      referencedRelation: "expedientes_legales"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documentos_legales_subido_por_fkey"
      columns: ["subido_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"donacion_respaldos": {
                  Row: {
                    "creado_en": string,"donacion_id": string,"id": string,"ruta_storage": string,"subido_por": string | null,"tipo_respaldo": Database["public"]['Enums']["tipo_respaldo_donacion"]
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"donacion_id": string,"id"?: string,"ruta_storage": string,"subido_por"?: string | null,"tipo_respaldo": Database["public"]['Enums']["tipo_respaldo_donacion"]
                  }
                  Update: {
                    "creado_en"?: string,"donacion_id"?: string,"id"?: string,"ruta_storage"?: string,"subido_por"?: string | null,"tipo_respaldo"?: Database["public"]['Enums']["tipo_respaldo_donacion"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "donacion_respaldos_donacion_id_fkey"
      columns: ["donacion_id"]
isOneToOne: false
      referencedRelation: "donaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "donacion_respaldos_subido_por_fkey"
      columns: ["subido_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"donaciones": {
                  Row: {
                    "actualizado_en": string,"cantidad": number | null,"creado_en": string,"descripcion": string,"donante": string,"eliminado_en": string | null,"estado": Database["public"]['Enums']["estado_donacion"],"fecha": string,"id": string,"metodo_valorizacion": string | null,"moneda": string | null,"organizacion_id": string,"origen": string | null,"pais_id": string,"programa_id": string | null,"registrada_por": string | null,"tipo": Database["public"]['Enums']["tipo_donacion"],"tipo_donante": string,"unidad": string | null,"valor_estimado": number | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"cantidad"?: number | null,"creado_en"?: string,"descripcion": string,"donante": string,"eliminado_en"?: string | null,"estado"?: Database["public"]['Enums']["estado_donacion"],"fecha": string,"id"?: string,"metodo_valorizacion"?: string | null,"moneda"?: string | null,"organizacion_id": string,"origen"?: string | null,"pais_id": string,"programa_id"?: string | null,"registrada_por"?: string | null,"tipo": Database["public"]['Enums']["tipo_donacion"],"tipo_donante": string,"unidad"?: string | null,"valor_estimado"?: number | null,"version"?: number
                  }
                  Update: {
                    "actualizado_en"?: string,"cantidad"?: number | null,"creado_en"?: string,"descripcion"?: string,"donante"?: string,"eliminado_en"?: string | null,"estado"?: Database["public"]['Enums']["estado_donacion"],"fecha"?: string,"id"?: string,"metodo_valorizacion"?: string | null,"moneda"?: string | null,"organizacion_id"?: string,"origen"?: string | null,"pais_id"?: string,"programa_id"?: string | null,"registrada_por"?: string | null,"tipo"?: Database["public"]['Enums']["tipo_donacion"],"tipo_donante"?: string,"unidad"?: string | null,"valor_estimado"?: number | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "donaciones_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "donaciones_pais_id_fkey"
      columns: ["pais_id"]
isOneToOne: false
      referencedRelation: "paises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "donaciones_programa_id_fkey"
      columns: ["programa_id"]
isOneToOne: false
      referencedRelation: "programas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "donaciones_registrada_por_fkey"
      columns: ["registrada_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"evidencias": {
                  Row: {
                    "creado_en": string,"descripcion": string,"eliminado_en": string | null,"id": string,"mime_type": string,"nombre_archivo": string,"origen_id": string,"origen_tipo": Database["public"]['Enums']["origen_evidencia"],"pais_id": string,"publicable": boolean,"ruta_storage": string,"subida_por": string,"tamano_bytes": number,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"descripcion": string,"eliminado_en"?: string | null,"id"?: string,"mime_type": string,"nombre_archivo": string,"origen_id": string,"origen_tipo": Database["public"]['Enums']["origen_evidencia"],"pais_id": string,"publicable"?: boolean,"ruta_storage": string,"subida_por": string,"tamano_bytes": number,"version"?: number
                  }
                  Update: {
                    "creado_en"?: string,"descripcion"?: string,"eliminado_en"?: string | null,"id"?: string,"mime_type"?: string,"nombre_archivo"?: string,"origen_id"?: string,"origen_tipo"?: Database["public"]['Enums']["origen_evidencia"],"pais_id"?: string,"publicable"?: boolean,"ruta_storage"?: string,"subida_por"?: string,"tamano_bytes"?: number,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "evidencias_pais_id_fkey"
      columns: ["pais_id"]
isOneToOne: false
      referencedRelation: "paises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "evidencias_subida_por_fkey"
      columns: ["subida_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"expedientes_legales": {
                  Row: {
                    "actualizado_en": string,"creado_en": string,"eliminado_en": string | null,"fecha_constitucion": string | null,"id": string,"numero_registro": string | null,"organizacion_id": string,"pais_id": string,"personalidad_juridica": Database["public"]['Enums']["personalidad_juridica"],"tipo_personalidad": string | null,"vigencia_directiva": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"creado_en"?: string,"eliminado_en"?: string | null,"fecha_constitucion"?: string | null,"id"?: string,"numero_registro"?: string | null,"organizacion_id": string,"pais_id": string,"personalidad_juridica": Database["public"]['Enums']["personalidad_juridica"],"tipo_personalidad"?: string | null,"vigencia_directiva"?: string | null
                  }
                  Update: {
                    "actualizado_en"?: string,"creado_en"?: string,"eliminado_en"?: string | null,"fecha_constitucion"?: string | null,"id"?: string,"numero_registro"?: string | null,"organizacion_id"?: string,"pais_id"?: string,"personalidad_juridica"?: Database["public"]['Enums']["personalidad_juridica"],"tipo_personalidad"?: string | null,"vigencia_directiva"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "expedientes_legales_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: true
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expedientes_legales_pais_id_fkey"
      columns: ["pais_id"]
isOneToOne: false
      referencedRelation: "paises"
      referencedColumns: ["id"]
    }
                  ]
                },"indicadores": {
                  Row: {
                    "id": string,"nombre": string,"unidad": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string,"nombre": string,"unidad": string
                  }
                  Update: {
                    "id"?: string,"nombre"?: string,"unidad"?: string
                  }
                  Relationships: [
                    
                  ]
                },"lineas_accion": {
                  Row: {
                    "actualizado_en": string,"creado_en": string,"eliminado_en": string | null,"id": string,"nombre": string,"orden": number,"programa_id": string,"resultado_esperado": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"creado_en"?: string,"eliminado_en"?: string | null,"id"?: string,"nombre": string,"orden"?: number,"programa_id": string,"resultado_esperado": string
                  }
                  Update: {
                    "actualizado_en"?: string,"creado_en"?: string,"eliminado_en"?: string | null,"id"?: string,"nombre"?: string,"orden"?: number,"programa_id"?: string,"resultado_esperado"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lineas_accion_programa_id_fkey"
      columns: ["programa_id"]
isOneToOne: false
      referencedRelation: "programas"
      referencedColumns: ["id"]
    }
                  ]
                },"login_intentos": {
                  Row: {
                    "actualizado_en": string,"bloqueado_hasta": string | null,"correo": string,"fallidos": number
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"bloqueado_hasta"?: string | null,"correo": string,"fallidos"?: number
                  }
                  Update: {
                    "actualizado_en"?: string,"bloqueado_hasta"?: string | null,"correo"?: string,"fallidos"?: number
                  }
                  Relationships: [
                    
                  ]
                },"organizaciones": {
                  Row: {
                    "actualizado_en": string,"archivada_en": string | null,"beneficiarios_atendidos": number,"comuna": string,"correo": NonNullable<Json>,"creado_en": string,"descripcion": string,"direccion": string,"eliminado_en": string | null,"estado": Database["public"]['Enums']["estado_organizacion"],"id": string,"nombre": string,"nombre_normalizado": string | null,"objetivos_acordados": string | null,"pais_id": string,"publico_objetivo": string,"redes_sociales": NonNullable<Json>,"region": string,"representante": string,"telefono": NonNullable<Json>,"tipo": Database["public"]['Enums']["tipo_organizacion"],"tipo_otro": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"archivada_en"?: string | null,"beneficiarios_atendidos": number,"comuna": string,"correo": NonNullable<Json>,"creado_en"?: string,"descripcion": string,"direccion": string,"eliminado_en"?: string | null,"estado"?: Database["public"]['Enums']["estado_organizacion"],"id"?: string,"nombre": string,"nombre_normalizado"?: never,"objetivos_acordados"?: string | null,"pais_id": string,"publico_objetivo": string,"redes_sociales": NonNullable<Json>,"region": string,"representante": string,"telefono": NonNullable<Json>,"tipo": Database["public"]['Enums']["tipo_organizacion"],"tipo_otro"?: string | null,"version"?: number
                  }
                  Update: {
                    "actualizado_en"?: string,"archivada_en"?: string | null,"beneficiarios_atendidos"?: number,"comuna"?: string,"correo"?: NonNullable<Json>,"creado_en"?: string,"descripcion"?: string,"direccion"?: string,"eliminado_en"?: string | null,"estado"?: Database["public"]['Enums']["estado_organizacion"],"id"?: string,"nombre"?: string,"nombre_normalizado"?: never,"objetivos_acordados"?: string | null,"pais_id"?: string,"publico_objetivo"?: string,"redes_sociales"?: NonNullable<Json>,"region"?: string,"representante"?: string,"telefono"?: NonNullable<Json>,"tipo"?: Database["public"]['Enums']["tipo_organizacion"],"tipo_otro"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "organizaciones_pais_id_fkey"
      columns: ["pais_id"]
isOneToOne: false
      referencedRelation: "paises"
      referencedColumns: ["id"]
    }
                  ]
                },"paises": {
                  Row: {
                    "activo": boolean,"codigo": string,"codigo_telefonico": string,"creado_en": string,"id": string,"nombre": string,"zona_horaria": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"codigo": string,"codigo_telefonico": string,"creado_en"?: string,"id"?: string,"nombre": string,"zona_horaria": string
                  }
                  Update: {
                    "activo"?: boolean,"codigo"?: string,"codigo_telefonico"?: string,"creado_en"?: string,"id"?: string,"nombre"?: string,"zona_horaria"?: string
                  }
                  Relationships: [
                    
                  ]
                },"perfiles": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"correo": string,"creado_en": string,"id": string,"nombre": string,"pais_id": string | null,"rol": Database["public"]['Enums']["rol_usuario"]
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"correo": string,"creado_en"?: string,"id": string,"nombre": string,"pais_id"?: string | null,"rol": Database["public"]['Enums']["rol_usuario"]
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"correo"?: string,"creado_en"?: string,"id"?: string,"nombre"?: string,"pais_id"?: string | null,"rol"?: Database["public"]['Enums']["rol_usuario"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "perfiles_pais_id_fkey"
      columns: ["pais_id"]
isOneToOne: false
      referencedRelation: "paises"
      referencedColumns: ["id"]
    }
                  ]
                },"planes": {
                  Row: {
                    "actualizado_en": string,"creado_en": string,"eliminado_en": string | null,"fecha_inicio": string,"fecha_termino": string,"id": string,"nombre": string,"objetivo_general": string,"objetivos_especificos": string,"organizacion_id": string,"pais_id": string,"programa_id": string,"responsable_id": string,"resultado_esperado": string,"situacion": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"creado_en"?: string,"eliminado_en"?: string | null,"fecha_inicio": string,"fecha_termino": string,"id"?: string,"nombre": string,"objetivo_general": string,"objetivos_especificos": string,"organizacion_id": string,"pais_id": string,"programa_id": string,"responsable_id": string,"resultado_esperado": string,"situacion": string,"version"?: number
                  }
                  Update: {
                    "actualizado_en"?: string,"creado_en"?: string,"eliminado_en"?: string | null,"fecha_inicio"?: string,"fecha_termino"?: string,"id"?: string,"nombre"?: string,"objetivo_general"?: string,"objetivos_especificos"?: string,"organizacion_id"?: string,"pais_id"?: string,"programa_id"?: string,"responsable_id"?: string,"resultado_esperado"?: string,"situacion"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "planes_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "planes_pais_id_fkey"
      columns: ["pais_id"]
isOneToOne: false
      referencedRelation: "paises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "planes_programa_id_fkey"
      columns: ["programa_id"]
isOneToOne: false
      referencedRelation: "programas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "planes_responsable_id_fkey"
      columns: ["responsable_id"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"productos_cotizacion": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"creado_en": string,"descripcion": string,"eliminado_en": string | null,"id": string,"nombre": string,"organizacion_id": string,"pais_id": string,"precio_referencial": number | null,"unidad": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"descripcion"?: string,"eliminado_en"?: string | null,"id"?: string,"nombre": string,"organizacion_id": string,"pais_id": string,"precio_referencial"?: number | null,"unidad"?: string
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"descripcion"?: string,"eliminado_en"?: string | null,"id"?: string,"nombre"?: string,"organizacion_id"?: string,"pais_id"?: string,"precio_referencial"?: number | null,"unidad"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "productos_cotizacion_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "productos_cotizacion_pais_id_fkey"
      columns: ["pais_id"]
isOneToOne: false
      referencedRelation: "paises"
      referencedColumns: ["id"]
    }
                  ]
                },"programas": {
                  Row: {
                    "actualizado_en": string,"creado_en": string,"descripcion": string,"eliminado_en": string | null,"estado": Database["public"]['Enums']["estado_programa"],"id": string,"imagen_url": string | null,"nombre": string,"objetivo_general": string,"objetivos_especificos": string,"referencias_ods_esg": string | null,"resultados_esperados": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"creado_en"?: string,"descripcion": string,"eliminado_en"?: string | null,"estado"?: Database["public"]['Enums']["estado_programa"],"id"?: string,"imagen_url"?: string | null,"nombre": string,"objetivo_general": string,"objetivos_especificos": string,"referencias_ods_esg"?: string | null,"resultados_esperados": string
                  }
                  Update: {
                    "actualizado_en"?: string,"creado_en"?: string,"descripcion"?: string,"eliminado_en"?: string | null,"estado"?: Database["public"]['Enums']["estado_programa"],"id"?: string,"imagen_url"?: string | null,"nombre"?: string,"objetivo_general"?: string,"objetivos_especificos"?: string,"referencias_ods_esg"?: string | null,"resultados_esperados"?: string
                  }
                  Relationships: [
                    
                  ]
                },"seguridad_eventos_auth": {
                  Row: {
                    "correo": string | null,"creado_en": string,"id": string,"ip": string | null,"rol": Database["public"]['Enums']["rol_usuario"] | null,"tipo": string,"user_agent": string | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "correo"?: string | null,"creado_en"?: string,"id"?: string,"ip"?: string | null,"rol"?: Database["public"]['Enums']["rol_usuario"] | null,"tipo": string,"user_agent"?: string | null,"user_id"?: string | null
                  }
                  Update: {
                    "correo"?: string | null,"creado_en"?: string,"id"?: string,"ip"?: string | null,"rol"?: Database["public"]['Enums']["rol_usuario"] | null,"tipo"?: string,"user_agent"?: string | null,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"solicitudes_cotizacion": {
                  Row: {
                    "actualizado_en": string,"cantidad_estimada": number | null,"creado_en": string,"eliminado_en": string | null,"estado": Database["public"]['Enums']["estado_cotizacion"],"gestionada_por": string | null,"id": string,"mensaje": string,"organizacion_id": string | null,"pais_id": string,"producto": string,"remitente_email": string,"remitente_nombre": string,"remitente_telefono": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"cantidad_estimada"?: number | null,"creado_en"?: string,"eliminado_en"?: string | null,"estado"?: Database["public"]['Enums']["estado_cotizacion"],"gestionada_por"?: string | null,"id"?: string,"mensaje": string,"organizacion_id"?: string | null,"pais_id": string,"producto": string,"remitente_email": string,"remitente_nombre": string,"remitente_telefono"?: string | null
                  }
                  Update: {
                    "actualizado_en"?: string,"cantidad_estimada"?: number | null,"creado_en"?: string,"eliminado_en"?: string | null,"estado"?: Database["public"]['Enums']["estado_cotizacion"],"gestionada_por"?: string | null,"id"?: string,"mensaje"?: string,"organizacion_id"?: string | null,"pais_id"?: string,"producto"?: string,"remitente_email"?: string,"remitente_nombre"?: string,"remitente_telefono"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "solicitudes_cotizacion_gestionada_por_fkey"
      columns: ["gestionada_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "solicitudes_cotizacion_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "solicitudes_cotizacion_pais_id_fkey"
      columns: ["pais_id"]
isOneToOne: false
      referencedRelation: "paises"
      referencedColumns: ["id"]
    }
                  ]
                },"solicitudes_cotizacion_detalle": {
                  Row: {
                    "cantidad": number,"creado_en": string,"id": string,"organizacion_id": string,"organizacion_nombre": string,"precio_referencial": number | null,"producto_id": string,"producto_nombre": string,"solicitud_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cantidad": number,"creado_en"?: string,"id"?: string,"organizacion_id": string,"organizacion_nombre": string,"precio_referencial"?: number | null,"producto_id": string,"producto_nombre": string,"solicitud_id": string
                  }
                  Update: {
                    "cantidad"?: number,"creado_en"?: string,"id"?: string,"organizacion_id"?: string,"organizacion_nombre"?: string,"precio_referencial"?: number | null,"producto_id"?: string,"producto_nombre"?: string,"solicitud_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "solicitudes_cotizacion_detalle_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "solicitudes_cotizacion_detalle_producto_id_fkey"
      columns: ["producto_id"]
isOneToOne: false
      referencedRelation: "productos_cotizacion"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "solicitudes_cotizacion_detalle_solicitud_id_fkey"
      columns: ["solicitud_id"]
isOneToOne: false
      referencedRelation: "solicitudes_cotizacion"
      referencedColumns: ["id"]
    }
                  ]
                },"solicitudes_datos_personales": {
                  Row: {
                    "actualizado_en": string,"creado_en": string,"datos_afectados": string,"detalle": string,"estado": Database["public"]['Enums']["estado_solicitud_privacidad"],"id": string,"pais_id": string | null,"registrada_por": string,"resolucion": string | null,"responsable_id": string | null,"resuelto_en": string | null,"solicitante": string,"tipo": Database["public"]['Enums']["tipo_solicitud_privacidad"],"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"creado_en"?: string,"datos_afectados": string,"detalle": string,"estado"?: Database["public"]['Enums']["estado_solicitud_privacidad"],"id"?: string,"pais_id"?: string | null,"registrada_por": string,"resolucion"?: string | null,"responsable_id"?: string | null,"resuelto_en"?: string | null,"solicitante": string,"tipo": Database["public"]['Enums']["tipo_solicitud_privacidad"],"version"?: number
                  }
                  Update: {
                    "actualizado_en"?: string,"creado_en"?: string,"datos_afectados"?: string,"detalle"?: string,"estado"?: Database["public"]['Enums']["estado_solicitud_privacidad"],"id"?: string,"pais_id"?: string | null,"registrada_por"?: string,"resolucion"?: string | null,"responsable_id"?: string | null,"resuelto_en"?: string | null,"solicitante"?: string,"tipo"?: Database["public"]['Enums']["tipo_solicitud_privacidad"],"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "solicitudes_datos_personales_pais_id_fkey"
      columns: ["pais_id"]
isOneToOne: false
      referencedRelation: "paises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "solicitudes_datos_personales_registrada_por_fkey"
      columns: ["registrada_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "solicitudes_datos_personales_responsable_id_fkey"
      columns: ["responsable_id"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"solicitudes_invitado": {
                  Row: {
                    "actualizado_en": string,"creado_en": string,"eliminado_en": string | null,"estado": Database["public"]['Enums']["estado_solicitud_invitado"],"id": string,"institucion": string | null,"motivo": string | null,"revisada_en": string | null,"revisada_por": string | null,"solicitante_email": string,"solicitante_nombre": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"creado_en"?: string,"eliminado_en"?: string | null,"estado"?: Database["public"]['Enums']["estado_solicitud_invitado"],"id"?: string,"institucion"?: string | null,"motivo"?: string | null,"revisada_en"?: string | null,"revisada_por"?: string | null,"solicitante_email": string,"solicitante_nombre": string
                  }
                  Update: {
                    "actualizado_en"?: string,"creado_en"?: string,"eliminado_en"?: string | null,"estado"?: Database["public"]['Enums']["estado_solicitud_invitado"],"id"?: string,"institucion"?: string | null,"motivo"?: string | null,"revisada_en"?: string | null,"revisada_por"?: string | null,"solicitante_email"?: string,"solicitante_nombre"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "solicitudes_invitado_revisada_por_fkey"
      columns: ["revisada_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "actualizar_cotizacion":
{ Args: { "p_cotizacion_id": string,"p_estado": string }; Returns: boolean
                           },
"catalogo_institucional_publico":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"cerrar_sesion_invitado":
{ Args: { "p_sesion": string }; Returns: boolean
                           },
"cifras_publicas":
{ Args: Record<PropertyKey, never>; Returns: {
              "accionesEjecutadas": number,"beneficiarios": number,"organizaciones": number,"pais": Json
            }[]
                           },
"confirmar_envio_invitado":
{ Args: { "p_acceso_id": string,"p_emision_id": string,"p_enviado": boolean,"p_proveedor_id"?: string }; Returns: boolean
                           },
"consultar_registros_invitado":
{ Args: { "p_categoria": string,"p_organizacion_id"?: string,"p_pagina"?: number,"p_pais_id": string,"p_plan_id"?: string,"p_sesion": string }; Returns: Json
                           },
"consultar_sesion_invitado":
{ Args: { "p_sesion": string }; Returns: Json
                           },
"consumir_enlace_invitado":
{ Args: { "p_sesion": string,"p_token": string }; Returns: Json
                           },
"crear_acta_completa":
{ Args: { "p_accion_id": string,"p_asistentes_externos": (string)[],"p_asistentes_internos": (string)[],"p_compromisos": Json,"p_fecha": string,"p_notas": string,"p_objetivo": string,"p_plan_id": string }; Returns: {
              "acta_id": string,"pais_id": string
            }[]
                           },
"crear_coordinador":
{ Args: { "p_correo": string,"p_nombre": string,"p_pais_id": string,"p_password": string }; Returns: string
                           },
"crear_evidencia_con_consentimiento":
{ Args: { "p_declaracion": string,"p_descripcion": string,"p_id": string,"p_incluye_menores": boolean,"p_incluye_personas": boolean,"p_mime_type": string,"p_nombre_archivo": string,"p_origen_id": string,"p_origen_tipo": Database["public"]['Enums']["origen_evidencia"],"p_pais_id": string,"p_publicable": boolean,"p_ruta_storage": string,"p_tamano_bytes": number }; Returns: string
                           },
"decidir_solicitud_invitado":
{ Args: { "p_decision": string,"p_emision_id": string,"p_solicitud_id": string,"p_token_hash": string }; Returns: Json
                           },
"es_administrador":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"es_personal_fge":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"estado_bloqueo_login":
{ Args: { "p_correo": string }; Returns: {
              "bloqueado_hasta": string,"fallidos": number
            }[]
                           },
"f_unaccent":
{ Args: { "": string }; Returns: string
                           },
"fecha_local_pais":
{ Args: { "p_pais_id": string }; Returns: string
                           },
"guardar_programa":
{ Args: { "p_descripcion": string,"p_id": string,"p_imagen_url": string,"p_lineas": Json,"p_nombre": string,"p_objetivo_general": string,"p_objetivos_especificos": string,"p_referencias_ods_esg": string,"p_resultados_esperados": string }; Returns: string
                           },
"consultar_bandeja_cotizaciones":
{ Args: { "p_estado"?: string,"p_pais_id"?: string,"p_busqueda"?: string,"p_pagina"?: number }; Returns: Json
                           },
"listar_cotizaciones":
{ Args: { "p_estado"?: string,"p_limite"?: number,"p_pagina"?: number,"p_pais_id"?: string }; Returns: Json
                           },
"listar_multimedia_publica":
{ Args: { "p_despues"?: string,"p_limite"?: number }; Returns: {
              "id": string,"tipoArchivo": string
            }[]
                           },
"listar_organizaciones_cotizacion":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"listar_productos_cotizacion":
{ Args: { "p_pais_id"?: string }; Returns: Json
                           },
"listar_solicitudes_invitado":
{ Args: { "p_estado"?: string,"p_pagina"?: number }; Returns: Json
                           },
"listar_usuarios_internos_acta":
{ Args: Record<PropertyKey, never>; Returns: {
              "correo": string,"id": string,"nombre": string
            }[]
                           },
"multimedia_publica_vigente":
{ Args: Record<PropertyKey, never>; Returns: {
              "creado_en": string,
"descripcion": string,
"eliminado_en": string | null,
"id": string,
"mime_type": string,
"nombre_archivo": string,
"origen_id": string,
"origen_tipo": Database["public"]['Enums']["origen_evidencia"],
"pais_id": string,
"publicable": boolean,
"ruta_storage": string,
"subida_por": string,
"tamano_bytes": number,
"version": number
            }[]
                          SetofOptions: {
        from: "*"
        to: "evidencias"
        isOneToOne: false
        isSetofReturn: true
      } },
"nombres_personal":
{ Args: { "p_ids": (string)[] }; Returns: {
              "id": string,"nombre": string
            }[]
                           },
"objeto_evidencia_registrado":
{ Args: { "p_nombre": string }; Returns: boolean
                           },
"organizacion_de_origen_evidencia":
{ Args: { "p_id": string,"p_tipo": Database["public"]['Enums']["origen_evidencia"] }; Returns: string
                           },
"pais_de_accion":
{ Args: { "p_accion_id": string }; Returns: string
                           },
"pais_de_acta":
{ Args: { "p_acta_id": string }; Returns: string
                           },
"pais_de_diagnostico":
{ Args: { "p_diagnostico_id": string }; Returns: string
                           },
"pais_de_donacion":
{ Args: { "p_donacion_id": string }; Returns: string
                           },
"pais_de_evidencia":
{ Args: { "p_evidencia_id": string }; Returns: string
                           },
"pais_de_expediente":
{ Args: { "p_expediente_id": string }; Returns: string
                           },
"pais_de_organizacion":
{ Args: { "p_organizacion_id": string }; Returns: string
                           },
"pais_de_origen_evidencia":
{ Args: { "p_id": string,"p_tipo": Database["public"]['Enums']["origen_evidencia"] }; Returns: string
                           },
"paises_operables":
{ Args: Record<PropertyKey, never>; Returns: {
              "codigo": string,"es_principal": boolean,"id": string,"nombre": string,"zona_horaria": string
            }[]
                           },
"perfil_actual":
{ Args: Record<PropertyKey, never>; Returns: {
              "activo": boolean,
"actualizado_en": string,
"correo": string,
"creado_en": string,
"id": string,
"nombre": string,
"pais_id": string | null,
"rol": Database["public"]['Enums']["rol_usuario"]
            }
                          SetofOptions: {
        from: "*"
        to: "perfiles"
        isOneToOne: true
        isSetofReturn: false
      } },
"preparar_acceso_evidencia":
{ Args: { "p_evidencia_id": string }; Returns: {
              "mime_type": string,"ruta_storage": string
            }[]
                           },
"preparar_acceso_evidencia_publica":
{ Args: { "p_evidencia_id": string }; Returns: {
              "mime_type": string,"ruta_storage": string
            }[]
                           },
"preparar_descarga_documento_legal":
{ Args: { "p_documento_id": string }; Returns: {
              "pais_id": string,"ruta_storage": string,"tipo": Database["public"]['Enums']["tipo_documento_legal"]
            }[]
                           },
"puede_escribir_pais":
{ Args: { "p_pais_id": string }; Returns: boolean
                           },
"puede_leer_legal":
{ Args: { "p_pais_id": string }; Returns: boolean
                           },
"puede_leer_pais":
{ Args: { "p_pais_id": string }; Returns: boolean
                           },
"puede_subir_evidencia":
{ Args: { "p_nombre": string }; Returns: boolean
                           },
"reemitir_acceso_invitado":
{ Args: { "p_emision_id": string,"p_solicitud_id": string,"p_token_hash": string }; Returns: Json
                           },
"registrar_exportacion_reporte":
{ Args: { "p_filtros": Json,"p_tipo"?: string }; Returns: string
                           },
"registrar_login_exitoso":
{ Args: { "p_correo": string,"p_ip": string,"p_user_agent": string,"p_user_id": string }; Returns: undefined
                           },
"registrar_login_fallido":
{ Args: { "p_correo": string,"p_ip": string,"p_user_agent": string }; Returns: {
              "bloqueado_hasta": string,"fallidos": number
            }[]
                           },
"registrar_logout":
{ Args: { "p_correo": string,"p_ip": string,"p_user_agent": string,"p_user_id": string }; Returns: undefined
                           },
"registrar_recuperacion_password":
{ Args: { "p_correo": string,"p_ip": string,"p_user_agent": string }; Returns: undefined
                           },
"resumen_consulta_invitado":
{ Args: { "p_pais_id": string,"p_sesion": string }; Returns: Json
                           },
"revocar_acceso_invitado":
{ Args: { "p_solicitud_id": string }; Returns: boolean
                           },
"revocar_consentimiento_evidencia":
{ Args: { "p_evidencia_id": string }; Returns: boolean
                           },
"ruta_evidencia_valida":
{ Args: { "p_nombre": string }; Returns: boolean
                           },
"solicitar_acceso_invitado":
{ Args: { "p_correo": string,"p_institucion"?: string,"p_motivo"?: string,"p_nombre": string }; Returns: boolean
                           },
"solicitar_cotizacion":
{ Args: { "p_cantidad_estimada": number,"p_mensaje": string,"p_organizacion_id": string,"p_pais_id": string,"p_producto": string,"p_remitente_email": string,"p_remitente_nombre": string,"p_remitente_telefono": string }; Returns: Json
                           },
"solicitar_cotizacion_carrito":
{ Args: { "p_items": Json,"p_mensaje": string,"p_pais_id": string,"p_remitente_email": string,"p_remitente_nombre": string,"p_remitente_telefono": string }; Returns: Json
                           },
"tiene_cobertura_vigente":
{ Args: { "p_pais_id": string }; Returns: boolean
                           }
          }
          Enums: {
            "estado_accion": "no_iniciada"|"en_desarrollo"|"cancelada"|"cumplida","estado_compromiso": "pendiente"|"cumplido","estado_cotizacion": "solicitada"|"en_gestion"|"cotizada"|"cerrada"|"rechazada","estado_documento": "pendiente"|"no_aplica"|"cargado","estado_donacion": "comprometida"|"recibida"|"entregada"|"cerrada","estado_organizacion": "activa"|"historica","estado_programa": "activo"|"cerrado","estado_solicitud_invitado": "pendiente"|"aprobada"|"rechazada"|"revocada","estado_solicitud_privacidad": "pendiente"|"en_revision"|"resuelta"|"rechazada","origen_evidencia": "accion"|"acta"|"plan"|"donacion","periodicidad": "diaria"|"semanal"|"mensual","personalidad_juridica": "si"|"no"|"en_proceso","rol_usuario": "administrador"|"coordinador"|"invitado","tipo_documento_legal": "identidad_representante"|"identificacion_legal"|"estatutos","tipo_donacion": "dinero"|"producto"|"servicio"|"insumos"|"otro","tipo_organizacion": "comedor_solidario_merendero"|"centro_comunitario"|"emprendimiento_uv_mas"|"otra","tipo_respaldo_donacion": "comprobante"|"acta_entrega"|"certificado"|"fotografia","tipo_solicitud_privacidad": "acceso"|"rectificacion"|"eliminacion"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "estado_accion": ["no_iniciada", "en_desarrollo", "cancelada", "cumplida"],"estado_compromiso": ["pendiente", "cumplido"],"estado_cotizacion": ["solicitada", "en_gestion", "cotizada", "cerrada", "rechazada"],"estado_documento": ["pendiente", "no_aplica", "cargado"],"estado_donacion": ["comprometida", "recibida", "entregada", "cerrada"],"estado_organizacion": ["activa", "historica"],"estado_programa": ["activo", "cerrado"],"estado_solicitud_invitado": ["pendiente", "aprobada", "rechazada", "revocada"],"estado_solicitud_privacidad": ["pendiente", "en_revision", "resuelta", "rechazada"],"origen_evidencia": ["accion", "acta", "plan", "donacion"],"periodicidad": ["diaria", "semanal", "mensual"],"personalidad_juridica": ["si", "no", "en_proceso"],"rol_usuario": ["administrador", "coordinador", "invitado"],"tipo_documento_legal": ["identidad_representante", "identificacion_legal", "estatutos"],"tipo_donacion": ["dinero", "producto", "servicio", "insumos", "otro"],"tipo_organizacion": ["comedor_solidario_merendero", "centro_comunitario", "emprendimiento_uv_mas", "otra"],"tipo_respaldo_donacion": ["comprobante", "acta_entrega", "certificado", "fotografia"],"tipo_solicitud_privacidad": ["acceso", "rectificacion", "eliminacion"]
          }
        }
} as const
