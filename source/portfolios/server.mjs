import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { createServer, preview } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
const slotId = 'SLOT-1000';
const conflict = 'This time was just booked. Refresh to see availability.';
const defaultDatabase = join(process.env.XDG_STATE_HOME || join(homedir(), '.local', 'state'), 'scrolltide-full-stack', 'bookings.sqlite');

function json(response, status, value) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(value));
}

async function readBooking(request) {
  if (request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    request.resume();
    return null;
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 1024) {
      request.resume();
      return null;
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

export async function startBookingServer({ mode = 'preview', port = mode === 'dev' ? 5173 : 4173, database = process.env.BOOKING_DB || defaultDatabase } = {}) {
  if (mode !== 'dev' && mode !== 'preview') throw new Error('Use dev or preview.');
  if (mode === 'preview' && !existsSync(join(root, 'dist', 'index.html'))) throw new Error('Run npm run build before preview.');
  if (database !== ':memory:') mkdirSync(dirname(database), { recursive: true });
  const db = new DatabaseSync(database, { timeout: 5000 });
  let vite;

  try {
    db.exec(`CREATE TABLE IF NOT EXISTS bookings (
      booking_id TEXT NOT NULL PRIMARY KEY,
      slot_id TEXT NOT NULL UNIQUE CHECK (slot_id = 'SLOT-1000')
    ) STRICT`);
    const find = db.prepare('SELECT 1 FROM bookings WHERE slot_id = ?');
    // A single atomic statement handles the slot constraint; unrelated SQL errors still throw.
    const reserve = db.prepare(`INSERT INTO bookings (booking_id, slot_id) VALUES (?, ?)
      ON CONFLICT (slot_id) DO NOTHING RETURNING booking_id`);

    async function api(request, response, next) {
      const path = request.url?.split('?')[0];
      if (path !== '/api' && !path?.startsWith('/api/')) return next();

      try {
        if (path === '/api/slots' && request.method === 'GET') {
          return json(response, 200, { slots: [{ id: slotId, time: '10:00 UTC', available: !find.get(slotId) }] });
        }
        if (path === '/api/bookings' && request.method === 'POST') {
          const body = await readBooking(request);
          if (!body || typeof body !== 'object' || Object.keys(body).length !== 1 || body.slotId !== slotId) {
            return json(response, 400, { message: 'Provide the slot ID SLOT-1000.' });
          }
          const booking = reserve.get(randomUUID(), slotId);
          return booking
            ? json(response, 201, { bookingId: booking.booking_id })
            : json(response, 409, { message: conflict });
        }
        if (path === '/api/slots' || path === '/api/bookings') {
          response.setHeader('Allow', path === '/api/slots' ? 'GET' : 'POST');
          return json(response, 405, { message: 'Method not allowed.' });
        }
        return json(response, 404, { message: 'API route not found.' });
      } catch (error) {
        if (response.destroyed) return;
        console.error('Booking request failed:', error);
        return json(response, 500, { message: 'The booking service is unavailable.' });
      }
    }

    const network = { host: '127.0.0.1', port, strictPort: true, cors: false };
    const config = {
      root,
      configFile: false,
      plugins: [{
        name: 'booking-api',
        configureServer(server) { server.middlewares.use(api); },
        configurePreviewServer(server) { server.middlewares.use(api); },
      }],
    };
    if (mode === 'dev') {
      vite = await createServer({ ...config, server: {
        ...network,
        fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/*.sqlite', '**/*.sqlite-*', database] },
      } });
      await vite.listen();
    } else {
      vite = await preview({ ...config, preview: network });
    }
    vite.httpServer.once('close', () => db.close());
    const address = vite.httpServer.address();
    return { url: `http://127.0.0.1:${address.port}`, close: () => vite.close() };
  } catch (error) {
    await vite?.close();
    db.close();
    throw error;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values, positionals } = parseArgs({
    options: { port: { type: 'string' } },
    allowPositionals: true,
  });
  const [mode = 'preview'] = positionals;
  const port = values.port === undefined ? undefined : Number(values.port);
  if (positionals.length > 1 || (port !== undefined && (!Number.isInteger(port) || port < 0 || port > 65535))) {
    throw new Error('Usage: node server.mjs [dev|preview] [--port NUMBER]');
  }
  const server = await startBookingServer({ mode, port });
  console.log(`Booking ${mode}: ${server.url}`);
}
