import { handleApiRequest } from '../server/router.ts';

async function dispatch(request: Request): Promise<Response> {
  try {
    const response = await handleApiRequest(request);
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
