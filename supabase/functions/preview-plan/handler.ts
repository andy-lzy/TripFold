import type { CalendarDay, Screenshot } from './claude.ts';

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type Options = {
  supabaseUrl: string;
  anonKey: string;
  extract: (days: CalendarDay[], lines: string[]) => Promise<unknown[]>;
  transcribe: (image: Screenshot) => Promise<string>;
  send?: typeof fetch;
};

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { ...CORS, 'Cache-Control': 'no-store' } });
}

function imageMediaType(data: string): Screenshot['mediaType'] | null {
  try {
    const bytes = atob(data);
    if (bytes.length > MAX_IMAGE_BYTES) return null;
    if (bytes.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png';
    if (bytes.startsWith('\xff\xd8\xff')) return 'image/jpeg';
  } catch {
    // Invalid base64 cannot be sent to the provider as an image.
  }
  return null;
}

export function createPreviewHandler({ supabaseUrl, anonKey, extract, transcribe, send = fetch }: Options) {
  return async (request: Request): Promise<Response> => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
    const authorization = request.headers.get('Authorization');
    if (!authorization || !/^Bearer \S+$/i.test(authorization)) return json({ error: 'Sign in first' }, 401);

    const body = await request.json().catch(() => null);
    const { tripId, lines, image } = body ?? {};
    if (typeof tripId !== 'string' || !UUID.test(tripId)) return json({ error: 'Trip is required' }, 400);
    const readingImage = image !== undefined;
    if (readingImage) {
      if (lines !== undefined || typeof image !== 'string' || !image) return json({ error: 'Choose one screenshot to read' }, 400);
      if (image.length > 4 * Math.ceil(MAX_IMAGE_BYTES / 3)) return json({ error: 'Choose a screenshot up to 4 MiB' }, 413);
    } else if (!Array.isArray(lines) || !lines.length || lines.length > 120
      || lines.some((line) => typeof line !== 'string' || !line.trim()) || lines.join('\n').length > 12_000) {
      return json({ error: 'AI preview supports up to 120 lines and 12,000 characters.' }, 400);
    }

    // PostgREST validates the caller's JWT. All calls use the caller's RLS scope.
    const headers = { apikey: anonKey, Authorization: authorization, 'content-type': 'application/json' };
    try {
      const rights = await send(`${supabaseUrl}/rest/v1/rpc/has_trip_role`, {
        method: 'POST', headers,
        body: JSON.stringify({ p_trip_id: tripId, p_roles: ['owner', 'editor'] }),
      });
      if (rights.status === 401) return json({ error: 'Sign in first' }, 401);
      if (rights.status === 403 || (rights.ok && await rights.json() !== true)) return json({ error: 'Trip edit access required' }, 403);
      if (!rights.ok) throw new Error('Could not check trip access');

      if (readingImage) {
        const mediaType = imageMediaType(image);
        if (!mediaType) return json({ error: 'Choose a PNG or JPEG screenshot up to 4 MiB' }, 415);
        const text = await transcribe({ data: image, mediaType });
        return text ? json({ text }) : json({ error: 'No readable text was found' }, 422);
      }

      const response = await send(`${supabaseUrl}/rest/v1/trip_days?trip_id=eq.${tripId}&select=day_number,date&date=not.is.null&order=day_number`, { headers });
      if (!response.ok) throw new Error('Could not read trip days');
      const days: CalendarDay[] = await response.json();
      if (!days.length) return json({ assignments: [] });
      const dates = new Set(days.map((day) => day.date));
      const assignments = await extract(days, lines);
      return json({ assignments: assignments.flatMap((entry) => {
        const { line, date, ticket } = (entry ?? {}) as {
          line?: unknown;
          date?: unknown;
          ticket?: { title?: unknown; confirmation?: unknown; amount?: unknown; currency?: unknown };
        };
        if (typeof line !== 'number' || !Number.isInteger(line) || line < 1 || line > lines.length
          || typeof date !== 'string' || !ISO_DATE.test(date) || !dates.has(date)) return [];
        if (typeof ticket?.title !== 'string' || typeof ticket.confirmation !== 'string') return [{ line, date }];
        const { title, confirmation, amount, currency } = ticket;
        return [{ line, date, ticket: {
          title, confirmation,
          amount: typeof amount === 'string' ? amount : null,
          currency: typeof currency === 'string' ? currency : null,
        } }];
      }) });
    } catch {
      return json({ error: readingImage ? 'Screenshot reading is unavailable' : 'AI preview is unavailable. You can still use Preview with date headings.' }, 503);
    }
  };
}
