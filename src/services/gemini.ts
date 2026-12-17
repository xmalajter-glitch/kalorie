import type { AIAnalysisResult, FoodItem } from '../types/nutrition';
import { generateId } from '../utils/nutrition';

interface ServerAnalyzeResponse {
  title?: string;
  items?: Omit<FoodItem, 'id'>[];
  aiNote?: string;
  error?: string;
}

async function callAnalyzeApi(
  body: Record<string, unknown>,
  accessToken?: string | null
): Promise<AIAnalysisResult> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const response = await fetch('/api/analyze', {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  const rawText = await response.text();
  let data: ServerAnalyzeResponse;
  try {
    data = JSON.parse(rawText) as ServerAnalyzeResponse;
  } catch {
    if (response.status === 504) {
      throw new Error(
        'AI analýza trvala príliš dlho (HTTP 504). Skús to prosím ešte raz.'
      );
    }
    throw new Error(
      `Server vrátil neočakávanú odpoveď (HTTP ${response.status}). Skús to prosím znova.`
    );
  }

  if (!response.ok) {
    throw new Error(
      data.error || 'AI analýza je momentálne nedostupná. Skús to prosím neskôr.'
    );
  }

  const items: FoodItem[] = (data.items || []).map((item) => ({
    ...item,
    id: generateId('food'),
  }));

  if (items.length === 0) {
    throw new Error(
      data.aiNote || 'Nepodarilo sa rozpoznať žiadne jedlo. Skús inú fotku alebo popis.'
    );
  }

  return {
    title: data.title || items[0].name,
    items,
    aiNote: data.aiNote,
    isDemo: false,
  };
}

export async function analyzeFoodPhoto(params: {
  imageBase64: string;
  mimeType: string;
  userHint?: string;
  accessToken?: string | null;
}): Promise<AIAnalysisResult> {
  return callAnalyzeApi(
    {
      mode: 'photo',
      imageBase64: params.imageBase64,
      mimeType: params.mimeType,
      userHint: params.userHint,
    },
    params.accessToken
  );
}

export async function analyzeFoodText(params: {
  description: string;
  accessToken?: string | null;
}): Promise<AIAnalysisResult> {
  return callAnalyzeApi(
    {
      mode: 'text',
      description: params.description,
    },
    params.accessToken
  );
}
