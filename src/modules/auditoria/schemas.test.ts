import { describe, expect, it } from 'vitest';
import { filtrosAuditoriaSchema } from './schemas';

describe('filtros de auditoría', () => {
  it('acepta filtros y página por defecto', () => expect(filtrosAuditoriaSchema.parse({ desde: '2026-01-01', hasta: '2026-01-31' }).pagina).toBe(1));
  it('rechaza un rango invertido', () => expect(() => filtrosAuditoriaSchema.parse({ desde: '2026-02-01', hasta: '2026-01-31' })).toThrow());
  it('rechaza identificadores inválidos', () => expect(() => filtrosAuditoriaSchema.parse({ registroId: 'x' })).toThrow());
});
