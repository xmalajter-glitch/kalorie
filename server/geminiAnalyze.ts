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

export async function analyzeFoodOnServer(
  payload: AnalyzeRequestPayload,
  env: {
    apiKey?: string;
    model?: string;
  }
): Promise<ServerAnalysisResult> {
  const apiKey = env.apiKey?.trim();
  if (!apiKey) {
    throw new AnalyzeHttpError(
      503,
      'AI služba nie je na serveri nakonfigurovaná (chýba GEMINI_API_KEY).'
    );
  }

  const model = env.model?.trim() || 'gemini-flash-latest';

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

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: SYSTEM_INSTRUCTIONS }],
      },
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      },
    }),
  });

  if (!response.ok) {
    if (response.status === 429) {
      throw new AnalyzeHttpError(
        429,
        'AI služba je momentálne vyťažená. Počkaj chvíľu a skús to znova.'
      );
    }
    throw new AnalyzeHttpError(
      502,
      'AI analýza je dočasne nedostupná. Skús to prosím o chvíľu znova.'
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
