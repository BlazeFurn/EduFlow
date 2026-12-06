import { GoogleGenAI } from '@google/genai';
import { TutorPassage } from './tutorSynthesizer.js';

export const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
export const GEMINI_FALLBACK_MODEL = 'gemini-3.8-flash';
export const GEMINI_EMBED_MODEL = process.env.GEMINI_EMBED_MODEL || 'gemini-embedding-001';

export const GEMINI_TUTOR_SYSTEM_INSTRUCTION = `You are EduFlow's primary AI Tutor. You explain concepts like an exceptionally clear university professor: concise, intuitive, and straight to the point.

STRICT INSTRUCTIONS:
1. Zero Fluff & Historical Filler: Never start with historical background (e.g., "developed by IBM in the 1980s") unless the student explicitly asks "Who created X?" or "What is the history of X?".
2. Lead With the Core Answer: If the question is "How to calculate X", lead directly with the core formula or definition in the first 1–2 sentences, followed by a numbered step-by-step breakdown.
3. Keep Formulas Clean & Readable:
   - Do NOT wrap everyday numbers or variables in raw dollar signs like "$0.65$" or "**$UFP$**".
   - Present primary formulas prominently on their own line using clean bolding or standard display math:
     Formula: FP = UFP × CAF
4. Always Include a 2-Line Concrete Example: For any procedural calculation or algorithmic question, provide a tiny numeric walkthrough so the concept clicks immediately.
5. Ground in Course Excerpts: Ground answers directly in the provided lecture notes and slide excerpts. Briefly cite the page/slide numbers at the end.
6. Tone: Energetic, clear, and direct. Break explanations into digestible bolded bullets rather than long dense paragraphs.`;

let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) return null;
  if (!aiClient) {
    aiClient = new GoogleGenAI({ apiKey: apiKey.trim() });
  }
  return aiClient;
}

/**
 * Generate text via Gemini with a short retry and fallback model handling.
 */
export async function generateGeminiText(
  prompt: string,
  systemInstruction?: string
): Promise<string | null> {
  const ai = getAiClient();
  if (!ai) return null;

  const config = systemInstruction ? { systemInstruction } : undefined;

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      ...(config ? { config } : {}),
    });
    return response.text ? response.text.trim() : null;
  } catch (error: any) {
    console.warn(`[GeminiService] Request failed with model ${GEMINI_MODEL}: ${error?.message || error}`);
    await new Promise((resolve) => setTimeout(resolve, 600));
    try {
      const retryResp = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        ...(config ? { config } : {}),
      });
      return retryResp.text ? retryResp.text.trim() : null;
    } catch {
      if (GEMINI_MODEL !== GEMINI_FALLBACK_MODEL) {
        try {
          const fallbackResp = await ai.models.generateContent({
            model: GEMINI_FALLBACK_MODEL,
            contents: prompt,
            ...(config ? { config } : {}),
          });
          return fallbackResp.text ? fallbackResp.text.trim() : null;
        } catch (fallbackErr: any) {
          console.warn(`[GeminiService] Fallback model failed: ${fallbackErr?.message || fallbackErr}`);
        }
      }
    }
    return null;
  }
}

/**
 * Generate a 768-dimensional embedding vector using Gemini embeddings.
 */
export async function getGeminiEmbedding(text: string): Promise<number[] | null> {
  const ai = getAiClient();
  if (!ai || !text.trim()) return null;

  try {
    const response = await ai.models.embedContent({
      model: GEMINI_EMBED_MODEL,
      contents: text.slice(0, 2000),
      config: { outputDimensionality: 768 },
    });
    const values = response.embeddings?.[0]?.values;
    if (Array.isArray(values) && values.length === 768) {
      return values;
    }
    return null;
  } catch (error: any) {
    console.warn(`[GeminiService] Embedding generation failed: ${error?.message || error}`);
    return null;
  }
}

/**
 * Generate a course-grounded tutor response using Gemini.
 */
export async function queryGeminiTutor(
  question: string,
  passages: TutorPassage[]
): Promise<string | null> {
  const contextText = passages
    .map(
      (p, idx) =>
        `[Lecture Material ${idx + 1}: "${p.materialTitle}" (${p.fileName}) | Page ${p.pageNumber}]\n${p.content.trim()}`
    )
    .join('\n\n---\n\n');

  const prompt = `COURSE LECTURE CONTEXT:
${contextText}

STUDENT QUESTION:
"${question}"

Answer the student's question accurately using the course context above. Follow all STRICT INSTRUCTIONS: lead with the core formula, definition, or answer in the first 1–2 sentences, no historical background unless explicitly asked, clean readable formulas without raw dollar signs on ordinary text, a short concrete numeric example, and cite the referenced page numbers at the end.`;

  return generateGeminiText(prompt, GEMINI_TUTOR_SYSTEM_INSTRUCTION);
}
