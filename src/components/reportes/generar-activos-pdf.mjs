/** Solo desarrollo: node src/components/reportes/generar-activos-pdf.mjs
 * Recursos públicos, sin configuración ni secretos. WOFF latin contiene español
 * y es menor que WOFF2 en esta distribución; fontkit lo convierte al incrustar.
 * El generador productivo importa bytes estáticos, sin fs/fetch/URLs de runtime.
 */
import { readFileSync, writeFileSync } from 'node:fs';
const recursos = {
  logo: '../../../public/brand/logo-reportes.png',
  latoNormal: '../../../node_modules/@fontsource/lato/files/lato-latin-400-normal.woff',
  latoNegrita: '../../../node_modules/@fontsource/lato/files/lato-latin-700-normal.woff',
};
const lineas = ['// Generado con generar-activos-pdf.mjs. Solo recursos públicos PNG/WOFF.', '// No editar a mano. Total binario aproximado: 351 KiB.'];
for (const [nombre, ruta] of Object.entries(recursos)) {
  const bytes = readFileSync(new URL(ruta, import.meta.url));
  lineas.push(`export const ${nombre}Base64 = '${bytes.toString('base64')}';`);
}
writeFileSync(new URL('./activos-pdf.ts', import.meta.url), lineas.join('\n') + '\n');
