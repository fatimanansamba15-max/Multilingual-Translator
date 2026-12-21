import type { LangCode } from '../i18n/languages';

// Replace with your LAN IP or deployed FastAPI URL when testing on a device
export const API_BASE_URL = 'http://10.0.2.2:8000/v1';

export interface TranslateResult {
  translated_text: string;
  source_language: string;
  target_language: string;
  cached: boolean;
}

export async function translateText(params: {
  text: string;
  target_language: LangCode;
  source_language?: LangCode | null;
}): Promise<TranslateResult> {
  const res = await fetch(`${API_BASE_URL}/translate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function transcribeAudio(
  fileUri: string,
  language: LangCode
): Promise<{ text: string; language: string }> {
  const form = new FormData();
  form.append('language', language);
  form.append('audio', {
    uri: fileUri,
    name: 'recording.m4a',
    type: 'audio/m4a',
  } as any);

  const res = await fetch(`${API_BASE_URL}/stt`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function synthesizeSpeech(
  text: string,
  language: LangCode
): Promise<{ audio_url: string; voice: string }> {
  const res = await fetch(`${API_BASE_URL}/tts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}
