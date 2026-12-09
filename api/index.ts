import { handleApiRequest } from '../server/router.ts';

async function normalizeForwardedRequest(request: Request): Promise<Request> {
  const url = new URL(request.url);
  if (!url.searchParams.has('__path')) {
    return request;
  }

  const rawPath = url.searchParams.get('__path') ?? '';
  url.searchParams.delete('__path');
  const trimmed = rawPath.replace(/^\/+/, '');
  url.pathname = trimmed ? `/api/${trimmed}` : '/api';

  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return new Request(url.toString(), {
      method,
      headers: request.headers,
    });
  }

  const bodyBuffer = await request.arrayBuffer();
  return new Request(url.toString(), {
    method,
    headers: request.headers,
    body: bodyBuffer,
  });
}

async function dispatch(request: Request): Promise<Response> {
  try {
    const forwardedRequest = await normalizeForwardedRequest(request);
    const response = await handleApiRequest(forwardedRequest);
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (error) {
    console.error('[api] Unhandled error:', error);
    return Response.json(
      {
        error: 'INTERNAL_SERVER_ERROR',
        message: 'Unexpected server error.',
      },
      {
        status: 500,
        headers: { 'Cache-Control': 'no-store' },
      },
    );
  }
}

export const GET = dispatch;
export const POST = dispatch;
export const PATCH = dispatch;
export const DELETE = dispatch;
export const OPTIONS = dispatch;
