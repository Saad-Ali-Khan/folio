import { readingToolsHeaders } from '@/lib/reading-tools';

export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ path?: string[] }> };
export async function GET(request: Request, context: Context) {
  const paths = (await context.params).path ?? [];
  if (paths.length > 1 || (paths.length === 1 && !['goodreads', 'instagram'].includes(paths[0]))) {
    return new Response('Not found', { status: 404, headers: readingToolsHeaders });
  }
  return new Response(null, { status: 307, headers: {
    ...readingToolsHeaders,
    Location: '/api/admin/reading-tools' + (paths.length ? '/' + paths[0] : ''),
  } });
}
export async function HEAD(request: Request, context: Context) {
  return GET(request, context);
}
