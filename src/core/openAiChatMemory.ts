export type ChatTurn = { question: string; answer: string };
export const OPENAI_MEMORY_KEY = 'shadow.openai.operator-notes.v1';
export const MAX_NOTES = 12;
export const MAX_NOTE_CHARS = 500;
export const MAX_TURNS = 4;
export const MAX_TURN_CHARS = 1600;
export const MAX_DOCUMENT_CHARS = 24000;

export function normalizeOpenAiNotes(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const notes = new Set<string>();
  for (const candidate of value) {
    if (typeof candidate !== 'string') continue;
    const note = candidate.trim().slice(0, MAX_NOTE_CHARS);
    if (note) notes.add(note);
    if (notes.size === MAX_NOTES) break;
  }
  return [...notes];
}

export function parseOpenAiNotes(value: string | null): string[] {
  if (!value) return [];
  try { return normalizeOpenAiNotes(JSON.parse(value)); }
  catch { return []; }
}

export function sanitizeOpenAiHistory(value: unknown): ChatTurn[] {
  if (!Array.isArray(value)) return [];
  return value.slice(-MAX_TURNS).flatMap(turn => {
    if (typeof turn?.question !== 'string' || typeof turn?.answer !== 'string') return [];
    const question = turn.question.trim().slice(0, MAX_TURN_CHARS);
    const answer = turn.answer.trim().slice(0, MAX_TURN_CHARS);
    return question && answer ? [{ question, answer }] : [];
  });
}
