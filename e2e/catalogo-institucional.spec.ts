import { expect, test } from '@playwright/test';

test.describe('Contrato institucional y presentación pública', () => {
  test.skip(process.env.E2E_AUTH !== '1', 'Requiere el stack local de pruebas');
  test('API real sin sesión conserva su contrato y el sitio muestra solo seis resúmenes oficiales', async ({request, page}) => {
    const respuesta = await request.get('/api/publico/institucional');
    expect(respuesta.status()).toBe(200);
    expect(respuesta.headers()['cache-control']).toContain('no-store');
    const {datos} = await respuesta.json();
    expect(datos.length).toBeGreaterThan(0);
    for (const programa of datos) {
      expect(Object.keys(programa).sort()).toEqual(['descripcion', 'id', 'lineas', 'nombre']);
      for (const linea of programa.lineas) {
        expect(Object.keys(linea).sort()).toEqual(['id', 'nombre', 'resultadoEsperado']);
      }
    }
    const getInvalido = await request.get('/api/publico/institucional?rol=administrador');
    expect(getInvalido.status()).toBe(400);
    expect(getInvalido.headers()['cache-control']).toContain('no-store');
    expect((await request.post('/api/publico/institucional')).status()).toBe(405);
    await page.goto('/programas');
    await expect(page.locator('.programa-publico > h2')).toHaveText(['Formalización', 'Espacios con Valor', 'Referentes al Frente', 'Una Vuelta +', 'Voluntariado Corporativo', 'Donación de Recursos']);
    await expect(page.locator('[data-publicacion], .lineas')).toHaveCount(0);
    await expect(page.getByRole('button', {name: 'Volver a consultar'})).toHaveCount(0);
  });
});
