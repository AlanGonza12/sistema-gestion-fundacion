import { createHash } from 'node:crypto';
import { readdir, readFile, realpath } from 'node:fs/promises';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = await realpath(dirname(fileURLToPath(import.meta.url)));

try {
  const manifest = JSON.parse(await readFile(join(directory, 'manifest.json'), 'utf8'));
  if (manifest.version !== 1 || manifest.hashEncoding !== 'sha256-utf8-lf'
      || !manifest.files || Object.keys(manifest.files).length === 0) {
    throw new Error('El manifiesto tiene un formato inválido.');
  }

  const actualFiles = (await readdir(directory)).filter((name) => name !== 'manifest.json').sort();
  const expectedFiles = Object.keys(manifest.files).sort();
  if (JSON.stringify(actualFiles) !== JSON.stringify(expectedFiles)) {
    throw new Error('El inventario de archivos difiere del manifiesto.');
  }

  for (const [name, expected] of Object.entries(manifest.files)) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(name) || !/^[a-f0-9]{64}$/.test(expected)) {
      throw new Error('Nombre o hash inválido en el manifiesto.');
    }
    const resolved = await realpath(join(directory, name));
    if (!resolved.startsWith(directory + sep)) throw new Error('Archivo fuera del paquete.');
    const content = new TextDecoder('utf-8', { fatal: true }).decode(await readFile(resolved));
    const actual = createHash('sha256').update(content.replaceAll('\r\n', '\n')).digest('hex');
    if (actual !== expected) throw new Error('Contenido modificado: ' + name);
  }

  console.log('Integridad verificada en ' + expectedFiles.length + ' archivos.');
  console.log('Referencia de código: ' + manifest.sourceCommit);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
