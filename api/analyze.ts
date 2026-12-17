import {
  analyzeFoodOnServer,
  AnalyzeHttpError,
  type AnalyzeRequestPayload,
} from '../server/geminiAnalyze';

interface VercelRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  setHeader: (name: string, value: string) => void;
  json: (data: unknown) => void;
}

async function verifySupabaseToken(
  token: string,
  supabaseUrl: string,
  supabaseKey: string
): Promise<boolean> {
  const cleanUrl = supabaseUrl.trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
  const resp = await fetch(`${cleanUrl}/auth/v1/user`, {
    headers: {
      apikey: supabaseKey.trim(),
      Authorization: `Bearer ${token}`,
    },
  });
  return resp.ok;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Povolená je len metóda POST.' });
    return;
  }

  try {
    // Optional strict auth gate when REQUIRE_AUTH_FOR_AI=true is set on the server
    if (process.env.REQUIRE_AUTH_FOR_AI === 'true') {
      const authHeader = String(req.headers.authorization || '');
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
      const supabaseKey =
        process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';

      if (!token || !supabaseUrl || !supabaseKey) {
        res.status(401).json({ error: 'Pre AI skenovanie sa najprv prihlás.' });
        return;
      }

      const valid = await verifySupabaseToken(token, supabaseUrl, supabaseKey);
      if (!valid) {
        res.status(401).json({ error: 'Neplatné prihlásenie. Prihlás sa prosím znova.' });
        return;
      }
    }

    const payload = (
      typeof req.body === 'string' ? JSON.parse(req.body) : req.body
    ) as AnalyzeRequestPayload;

    const result = await analyzeFoodOnServer(payload, {
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL || 'gemini-flash-latest',
    });

    res.status(200).json(result);
  } catch (err) {
    if (err instanceof AnalyzeHttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Nastala chyba pri spracovaní požiadavky.' });
  }
}
