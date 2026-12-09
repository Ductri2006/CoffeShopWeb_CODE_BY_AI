import http from 'node:http';
import { handleApiRequest } from '../server/router.ts';

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT || 4174);
const MAX_BODY_BYTES = 1024 * 1024; // 1 MiB

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function toWebHeaders(nodeHeaders) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(nodeHeaders)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        headers.append(key, item);
      }
    } else {
      headers.set(key, value);
    }
  }
  return headers;
}

const server = http.createServer(async (req, res) => {
  try {
    const method = (req.method || 'GET').toUpperCase();
    const hostHeader = req.headers.host || `${HOST}:${PORT}`;
    const url = new URL(req.url || '/', `http://${hostHeader}`);
    const headers = toWebHeaders(req.headers);

    let body;
    if (method !== 'GET' && method !== 'HEAD') {
      const buf = await readRequestBody(req);
      if (buf.length > 0) {
        body = buf;
      }
    }

    const webRequest = new Request(url, {
      method,
      headers,
      ...(body !== undefined ? { body } : {}),
    });

    const webResponse = await handleApiRequest(webRequest);
    res.statusCode = webResponse.status;

    const setCookies =
      typeof webResponse.headers.getSetCookie === 'function'
        ? webResponse.headers.getSetCookie()
        : [];
    for (const [key, value] of webResponse.headers.entries()) {
      if (key.toLowerCase() === 'set-cookie') continue;
      res.setHeader(key, value);
    }
    if (setCookies.length > 0) {
      res.setHeader('Set-Cookie', setCookies);
    }

    const responseBuffer = Buffer.from(await webResponse.arrayBuffer());
    res.end(responseBuffer);
  } catch (error) {
    console.error('[local-api-server] Error handling request:', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(
      JSON.stringify({
        error: 'INTERNAL_SERVER_ERROR',
        message: 'Unexpected server error.',
      }),
    );
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[local-api-server] Listening at http://${HOST}:${PORT}`);
});
