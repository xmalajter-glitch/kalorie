export interface AnalyzeRequestPayload {
  mode: 'photo' | 'text';
  imageBase64?: string;
  mimeType?: string;
  userHint?: string;
  description?: string;
}

export interface AnalyzedFoodItem {
  name: string;
  weightG: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  confidence: 'high' | 'medium' | 'low';
}

export interface ServerAnalysisResult {
  title: string;
  items: AnalyzedFoodItem[];
  aiNote?: string;
}

interface RawGeminiItem {
  name?: string;
  weight_g?: number;
  calories?: number;
  protein_g?: number;
  carbs_g?: number;
  fat_g?: number;
  confidence?: 'high' | 'medium' | 'low';
}

interface RawGeminiResponse {
  meal_title?: string;
  items?: RawGeminiItem[];
  note?: string;
}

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

const SYSTEM_INSTRUCTIONS = `Si precízny slovenský nutričný asistent a expert na rozpoznávanie jedál z fotografií.
Tvojou úlohou je identifikovať všetky jednotlivé potraviny, prílohy, omáčky, nápoje a ingrediencie na fotografii (alebo v textovom popise) a čo najpresnejšie odhadnúť:
1. Názov každej položky po slovensky (zrozumiteľne a konkrétne, napr. "Grilované kuracie prsia", "Varená jazmínová ryža", "Zeleninový šalát s olivovým olejom").
2. Približnú hmotnosť v gramoch (weight_g) na základe veľkosti taniera, príboru a porcie.
3. Kalórie (calories v kcal) a makronutrienty (protein_g, carbs_g, fat_g v gramoch) pre odhadnutú váhu danej položky.
4. Istotu odhadu (confidence: "high", "medium" alebo "low").

Pravidlá:
- Vždy odpovedaj VÝHRADNE platným JSON objektom podľa požadovanej schémy.
- Všetky názvy a poznámky musia byť v slovenčine.
- Rozdeľ jedlo na logické produkty (napr. mäso, príloha, šalát, dresing osobitne), aby si používateľ mohol každú váhu jednoducho doladiť.
- Ak na fotke nie je jedlo, vráť prázdne pole items a vysvetlenie v poli note.`;

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    meal_title: {
      type: 'STRING',
      description: 'Stručný výstižný názov celého jedla po slovensky',
    },
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          weight_g: { type: 'NUMBER' },
          calories: { type: 'NUMBER' },
          protein_g: { type: 'NUMBER' },
          carbs_g: { type: 'NUMBER' },
          fat_g: { type: 'NUMBER' },
          confidence: {
            type: 'STRING',
            enum: ['high', 'medium', 'low'],
          },
        },
        required: ['name', 'weight_g', 'calories', 'protein_g', 'carbs_g', 'fat_g'],
      },
    },
    note: {
      type: 'STRING',
      description:
        'Krátka poznámka k odhadu porcie alebo skrytým tukom/omáčkam (max 1-2 vety po slovensky)',
    },
  },
  required: ['meal_title', 'items'],
};

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export class AnalyzeHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function cleanEnvValue(value?: string): string {
  if (!value) return '';
  return value.trim().replace(/^["']+|["']+$/g, '').trim();
}

export async function analyzeFoodOnServer(
  payload: AnalyzeRequestPayload,
  env: {
    apiKey?: string;
    model?: string;
  }
): Promise<ServerAnalysisResult> {
  const apiKey = cleanEnvValue(env.apiKey);
  if (!apiKey) {
    throw new AnalyzeHttpError(
      503,
      'AI služba nie je na serveri nakonfigurovaná (chýba GEMINI_API_KEY).'
    );
  }

  const primaryModel = cleanEnvValue(env.model) || 'gemini-3.5-flash-lite';
  const modelsToTry = Array.from(
    new Set([
      primaryModel,
      'gemini-3.5-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3.1-flash-lite',
      'gemini-3.5-flash',
      'gemini-flash-latest',
    ])
  );

  let parts: Record<string, unknown>[];
  if (payload.mode === 'photo') {
    if (!payload.imageBase64 || !payload.mimeType) {
      throw new AnalyzeHttpError(400, 'Chýbajú dáta fotografie na analýzu.');
    }
    if (payload.imageBase64.length > 8_000_000) {
      throw new AnalyzeHttpError(413, 'Fotografia je príliš veľká.');
    }
    const promptText = payload.userHint?.trim()
      ? `Analyzuj jedlo na tejto fotografii. Doplňujúca poznámka od používateľa: "${payload.userHint.trim()}". Vypíš všetky produkty, ich približnú hmotnosť v gramoch, kalórie a makronutrienty.`
      : 'Analyzuj jedlo na tejto fotografii. Vypíš všetky zistené produkty, ich približnú hmotnosť v gramoch, kalórie a makronutrienty.';

    parts = [
      { text: promptText },
      {
        inlineData: {
          mimeType: payload.mimeType,
          data: payload.imageBase64,
        },
      },
    ];
  } else if (payload.mode === 'text') {
    const desc = payload.description?.trim();
    if (!desc) {
      throw new AnalyzeHttpError(400, 'Zadaj prosím krátky popis jedla.');
    }
    parts = [
      {
        text: `Analyzuj nasledujúci popis jedla a rozdeľ ho na jednotlivé produkty s odhadnutou (alebo uvedenou) hmotnosťou v gramoch, kalóriami a makronutrientmi: "${desc}"`,
      },
    ];
  } else {
    throw new AnalyzeHttpError(400, 'Neplatný režim analýzy.');
  }

  let response: Response | null = null;
  let lastErrorStatus = 502;
  let lastErrorDetail = '';

  for (const model of modelsToTry) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const makeRequest = (includeThinkingConfig: boolean) => {
      const generationConfig: Record<string, unknown> = {
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      };
      if (includeThinkingConfig) {
        generationConfig.thinkingConfig = { thinkingLevel: 'minimal' };
      }

      return fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_INSTRUCTIONS }],
          },
          contents: [{ role: 'user', parts }],
          generationConfig,
        }),
      });
    };

    let attempt = await makeRequest(true);

    // If a specific model rejects thinkingLevel, retry immediately without thinkingConfig
    if (attempt.status === 400) {
      attempt = await makeRequest(false);
    }

    if (attempt.ok) {
      response = attempt;
      break;
    }

    lastErrorStatus = attempt.status;
    try {
      const errJson = (await attempt.json()) as {
        error?: { message?: string; status?: string };
      };
      lastErrorDetail = errJson?.error?.message || errJson?.error?.status || '';
    } catch {
      lastErrorDetail = '';
    }

    console.error(
      `[Kalorik AI] Model ${model} failed with HTTP ${attempt.status}: ${lastErrorDetail}`
    );

    // Retry with fallback model on 404 (model unavailable), 429 (quota), or 5xx (overloaded)
    if (attempt.status !== 404 && attempt.status !== 429 && attempt.status < 500) {
      break;
    }
  }

  if (!response) {
    if (lastErrorStatus === 429) {
      throw new AnalyzeHttpError(
        429,
        'AI služba je momentálne vyťažená. Počkaj chvíľu a skús to znova.'
      );
    }
    const safeDetail = lastErrorDetail
      ? ` (${lastErrorStatus}: ${lastErrorDetail.slice(0, 140)})`
      : ` (HTTP ${lastErrorStatus})`;
    throw new AnalyzeHttpError(
      502,
      `AI analýza je dočasne nedostupná${safeDetail}`
    );
  }

  const data = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new AnalyzeHttpError(
      502,
      'AI nevrátila žiadny výsledok. Skús to prosím znova.'
    );
  }

  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  let parsed: RawGeminiResponse;
  try {
    parsed = JSON.parse(cleaned) as RawGeminiResponse;
  } catch {
    throw new AnalyzeHttpError(
      502,
      'AI vrátila neočakávaný formát odpovede. Skús prosím fotku nasnímať znova.'
    );
  }

  const items: AnalyzedFoodItem[] = (parsed.items || [])
    .filter((it) => it && it.name)
    .map((it) => ({
      name: String(it.name).trim(),
      weightG: Math.max(1, Math.round(Number(it.weight_g) || 100)),
      calories: Math.max(0, Math.round(Number(it.calories) || 0)),
      proteinG: Math.max(0, round1(Number(it.protein_g) || 0)),
      carbsG: Math.max(0, round1(Number(it.carbs_g) || 0)),
      fatG: Math.max(0, round1(Number(it.fat_g) || 0)),
      confidence: it.confidence || 'medium',
    }));

  if (items.length === 0) {
    throw new AnalyzeHttpError(
      422,
      parsed.note ||
        'Na fotografii sa nepodarilo rozpoznať žiadne jedlo. Skús lepšie svetlo alebo doplň popis.'
    );
  }

  return {
    title: parsed.meal_title?.trim() || items[0].name,
    items,
    aiNote: parsed.note?.trim(),
  };
}

async function verifySupabaseToken(
  token: string,
  supabaseUrl: string,
  supabaseKey: string
): Promise<boolean> {
  const cleanUrl = supabaseUrl
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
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
    if (cleanEnvValue(process.env.REQUIRE_AUTH_FOR_AI) === 'true') {
      const authHeader = String(req.headers.authorization || '');
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const supabaseUrl = cleanEnvValue(
        process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
      );
      const supabaseKey = cleanEnvValue(
        process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY
      );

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
      model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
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
