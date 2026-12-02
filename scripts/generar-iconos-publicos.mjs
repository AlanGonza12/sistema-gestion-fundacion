// Deriva los iconos del isotipo original; conserva sus colores y proporciones.
import sharp from 'sharp';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const originales = new URL('../public/icons/logo-fge.png', import.meta.url);
const isotipo = await sharp(await readFile(originales)).extract({ left: 0, top: 0, width: 450, height: 326 }).resize({ width: 450 }).png().toBuffer();
const crearSvg = (maskable = false, imagen = isotipo) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><title>Fundación Gestionar Esperanzas</title><rect width="192" height="192" rx="${maskable ? 0 : 36}" fill="#ffffff"/><image x="${maskable ? 40 : 12}" y="${maskable ? 55 : 35}" width="${maskable ? 112 : 168}" height="${maskable ? 81 : 122}" href="data:image/png;base64,${imagen.toString('base64')}"/></svg>`;
const svg = crearSvg();
const isotipoFavicon = await sharp(isotipo).resize({ width: 192 }).png().toBuffer();
await writeFile(new URL('../public/favicon.svg', import.meta.url), crearSvg(false, isotipoFavicon) + '\n');
for (const size of [192, 512]) await sharp(Buffer.from(svg)).resize(size, size).png().toFile(fileURLToPath(new URL(`../public/icons/fge-${size}.png`, import.meta.url)));
await sharp(Buffer.from(crearSvg(true))).resize(512, 512).png().toFile(fileURLToPath(new URL('../public/icons/fge-maskable-512.png', import.meta.url)));
console.log('Favicon y tres iconos públicos generados desde el isotipo original.');
