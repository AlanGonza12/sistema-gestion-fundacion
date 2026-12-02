import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';

// Solo tests: buzón en memoria y loopback; nunca envía correos ni persiste enlaces.
const mensajes = new Map(); const fallos = new Set();
const port = Number(process.env.INVITADOS_MAILBOX_PORT ?? 55180);
const servidor = createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${port}`);
  res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'POST' && url.pathname === '/emails') {
    let cuerpo = ''; for await (const trozo of req) cuerpo += trozo;
    const mensaje = JSON.parse(cuerpo); const to = Array.isArray(mensaje.to) ? mensaje.to[0] : mensaje.to;
    if (fallos.has(to)) { res.statusCode = 500; res.end(JSON.stringify({ name: 'application_error', message: 'Fallo ficticio' })); return; }
    const clave = req.headers['idempotency-key'] ?? randomUUID();
    if (!mensajes.has(clave)) mensajes.set(clave, { ...mensaje, id: randomUUID(), destinatario: to });
    res.end(JSON.stringify({ id: mensajes.get(clave).id })); return;
  }
  if (url.pathname === '/mensajes' && req.method === 'GET') {
    res.end(JSON.stringify([...mensajes.values()].filter((m) => m.destinatario === url.searchParams.get('correo')))); return;
  }
  if (url.pathname === '/fallos') {
    if (req.method === 'POST') fallos.add(url.searchParams.get('correo'));
    if (req.method === 'DELETE') fallos.delete(url.searchParams.get('correo'));
    res.end('{}'); return;
  }
  res.statusCode = 404; res.end('{}');
});
servidor.listen(port, '127.0.0.1', () => process.stdout.write(`Buzón de pruebas local activo en puerto ${port}; mensajes solo en memoria.\n`));
