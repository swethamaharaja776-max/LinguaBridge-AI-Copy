import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { Router, type Response } from 'express';
import mammoth from 'mammoth';
import multer from 'multer';
import { z } from 'zod';
import { getLanguageName } from '../../src/shared/languages.ts';
import type { SubtitleCue } from '../../src/shared/types.ts';
import {
  ai,
  assertApiKey,
  audioAi,
  formatGeminiError,
  safeJsonParse,
  TEXT_MODEL,
  TRANSCRIBE_MODEL,
  TTS_MODEL,
  withRetry,
} from '../gemini.ts';
import { loadDb, logActivity, makeId, saveDb } from '../store.ts';
import { attachOptionalAuth, type AuthedRequest } from './auth.ts';

export const aiRouter = Router();
aiRouter.use(attachOptionalAuth);

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, JPEG, PNG, and WEBP images are supported.'));
    }
  },
});

const docUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const name = file.originalname.toLowerCase();
    const ok =
      file.mimetype === 'application/pdf' ||
      file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      file.mimetype === 'text/plain' ||
      name.endsWith('.pdf') ||
      name.endsWith('.docx') ||
      name.endsWith('.txt');
    if (ok) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, DOCX, and TXT documents are supported.'));
    }
  },
});

const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('audio/') || file.mimetype === 'video/webm') {
      cb(null, true);
    } else {
      cb(new Error('Please upload a valid audio recording (WAV, MP3, WEBM, OGG, M4A).'));
    }
  },
});

function splitIntoChunks(text: string, maxChars = 3200): string[] {
  if (text.length <= maxChars) return [text];
  const paragraphs = text.split(/\n{2,}/);
  const chunks: string[] = [];
  let current = '';
  for (const p of paragraphs) {
    if ((current + '\n\n' + p).length > maxChars && current) {
      chunks.push(current.trim());
      current = p;
    } else if (p.length > maxChars) {
      if (current) {
        chunks.push(current.trim());
        current = '';
      }
      const sentences = p.match(/[^.!?।。！？]+[.!?।。！？]*/g) || [p];
      let sChunk = '';
      for (const s of sentences) {
        if ((sChunk + ' ' + s).length > maxChars && sChunk) {
          chunks.push(sChunk.trim());
          sChunk = s;
        } else {
          sChunk += (sChunk ? ' ' : '') + s;
        }
      }
      if (sChunk.trim()) chunks.push(sChunk.trim());
    } else {
      current += (current ? '\n\n' : '') + p;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

function findMatchingGlossary(
  userId: string | undefined,
  text: string,
  sourceLang: string,
  targetLang: string,
  enabled = true
): Array<{ term: string; preferred: string; domain: string }> {
  if (!userId || !enabled) return [];
  const lower = text.toLowerCase();
  const entries = loadDb().glossary.filter((g) => g.userId === userId);
  return entries
    .filter((g) => {
      const targetOk = g.targetLang === targetLang;
      const sourceOk = sourceLang === 'auto' || g.sourceLang === 'auto' || g.sourceLang === sourceLang;
      return targetOk && sourceOk && g.term.trim().length > 0 && lower.includes(g.term.toLowerCase());
    })
    .slice(0, 40)
    .map((g) => ({ term: g.term, preferred: g.preferredTranslation, domain: g.domain }));
}

function formatGlossaryInstruction(matches: Array<{ term: string; preferred: string; domain: string }>): string {
  if (matches.length === 0) return '';
  const rules = matches.map((m) => `- "${m.term}" MUST be translated as "${m.preferred}" (${m.domain})`).join('\n');
  return `\nMandatory custom glossary terms (apply consistently):\n${rules}\n`;
}

// 1. Advanced Translation Engine
const translateSchema = z.object({
  text: z.string().trim().min(1, 'Please enter text to translate.').max(24000),
  sourceLang: z.string().trim().min(2).max(10).default('auto'),
  targetLang: z.string().trim().min(2).max(10),
  tone: z.enum(['standard', 'formal', 'informal', 'academic', 'technical', 'professional']).default('standard'),
  contextNote: z.string().trim().max(400).optional(),
  applyGlossary: z.boolean().default(true),
  saveToHistory: z.boolean().default(true),
});

aiRouter.post('/translate', async (req: AuthedRequest, res: Response) => {
  try {
    assertApiKey();
    const parsed = translateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid translation request.' });
      return;
    }
    const { text, sourceLang, targetLang, tone, contextNote, applyGlossary, saveToHistory } = parsed.data;
    const glossaryMatches = findMatchingGlossary(
      req.user?.id,
      text,
      sourceLang,
      targetLang,
      applyGlossary && (req.user?.preferences.glossaryAutoApply ?? true)
    );
    const chunks = splitIntoChunks(text, 3200);
    const targetName = getLanguageName(targetLang);
    const sourceLabel = sourceLang === 'auto' ? 'auto-detected language' : getLanguageName(sourceLang);
    const glossaryBlock = formatGlossaryInstruction(glossaryMatches);
    const contextBlock = contextNote ? `\nAdditional context: ${contextNote}\n` : '';

    if (chunks.length === 1) {
      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: TEXT_MODEL,
          system_instruction:
            `You are LinguaBridge AI's precision multilingual translator. Translate accurately from ${sourceLabel} into ${targetName} using a ${tone} tone. Preserve paragraph structure, formatting, names, and numbers.${glossaryBlock}${contextBlock}Return strictly the requested JSON schema.`,
          input: text,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                detectedLang: { type: 'string', description: 'ISO 639-1 code of the detected source language, e.g. en, ta, hi, fr' },
                detectedLangName: { type: 'string', description: 'English name of detected source language' },
                translation: { type: 'string', description: 'Primary high-accuracy translation' },
                alternatives: {
                  type: 'array',
                  items: { type: 'string' },
                  description: '2 to 3 natural alternative phrasings in the target language',
                },
                explanation: { type: 'string', description: 'Concise explanation of tone, nuance, and notable lexical choices' },
              },
              required: ['detectedLang', 'detectedLangName', 'translation', 'alternatives', 'explanation'],
            },
          },
          generation_config: { thinking_level: 'low' },
          store: false,
        })
      );

      const data = safeJsonParse<{
        detectedLang: string;
        detectedLangName: string;
        translation: string;
        alternatives: string[];
        explanation: string;
      }>(interaction.output_text, 'translation');

      let recordId: string | undefined;
      if (req.user && saveToHistory && req.user.preferences.saveHistory) {
        const db = loadDb();
        recordId = makeId('tr');
        db.translations.unshift({
          id: recordId,
          userId: req.user.id,
          sourceText: text,
          translatedText: data.translation,
          sourceLang,
          detectedLang: data.detectedLang,
          targetLang,
          tone,
          alternatives: data.alternatives ?? [],
          explanation: data.explanation ?? '',
          appliedGlossary: glossaryMatches.map((g) => ({ term: g.term, preferred: g.preferred })),
          chunksCount: 1,
          favourite: false,
          createdAt: new Date().toISOString(),
        });
        saveDb(db);
        logActivity(
          req.user.id,
          'translation',
          `Translated ${data.detectedLangName || sourceLabel} → ${targetName} (${tone})`
        );
      }

      res.json({
        ...data,
        chunksCount: 1,
        appliedGlossary: glossaryMatches,
        recordId,
      });
      return;
    }

    // Long-text chunked translation
    const translatedChunks: string[] = [];
    let detectedLang = sourceLang === 'auto' ? 'en' : sourceLang;
    let detectedLangName = getLanguageName(detectedLang);

    for (let i = 0; i < chunks.length; i += 1) {
      const chunk = chunks[i];
      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: TEXT_MODEL,
          system_instruction: `You are LinguaBridge AI's precision translator. Translate chunk ${i + 1} of ${chunks.length} from ${sourceLabel} into ${targetName} using a ${tone} tone. Keep formatting and paragraph breaks intact.${glossaryBlock}${contextBlock}`,
          input: chunk,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                detectedLang: { type: 'string' },
                detectedLangName: { type: 'string' },
                translation: { type: 'string' },
              },
              required: ['detectedLang', 'detectedLangName', 'translation'],
            },
          },
          generation_config: { thinking_level: 'low' },
          store: false,
        })
      );
      const parsedChunk = safeJsonParse<{ detectedLang: string; detectedLangName: string; translation: string }>(
        interaction.output_text,
        `chunk ${i + 1}`
      );
      if (i === 0) {
        detectedLang = parsedChunk.detectedLang;
        detectedLangName = parsedChunk.detectedLangName;
      }
      translatedChunks.push(parsedChunk.translation);
    }

    const combined = translatedChunks.join('\n\n');
    const explanation = `Long-text input was segmented into ${chunks.length} context-preserving chunks and translated in a consistent ${tone} register.`;

    let recordId: string | undefined;
    if (req.user && saveToHistory && req.user.preferences.saveHistory) {
      const db = loadDb();
      recordId = makeId('tr');
      db.translations.unshift({
        id: recordId,
        userId: req.user.id,
        sourceText: text.slice(0, 6000),
        translatedText: combined.slice(0, 6000),
        sourceLang,
        detectedLang,
        targetLang,
        tone,
        alternatives: [],
        explanation,
        appliedGlossary: glossaryMatches.map((g) => ({ term: g.term, preferred: g.preferred })),
        chunksCount: chunks.length,
        favourite: false,
        createdAt: new Date().toISOString(),
      });
      saveDb(db);
      logActivity(
        req.user.id,
        'translation',
        `Chunked translation (${chunks.length} segments) → ${targetName}`
      );
    }

    res.json({
      detectedLang,
      detectedLangName,
      translation: combined,
      alternatives: [],
      explanation,
      chunksCount: chunks.length,
      appliedGlossary: glossaryMatches,
      recordId,
    });
  } catch (err) {
    const info = formatGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 2. Translation Comparison Lab
const compareSchema = z.object({
  sourceText: z.string().trim().min(1).max(8000),
  sourceLang: z.string().trim().min(2).max(10).default('auto'),
  targetLang: z.string().trim().min(2).max(10),
  draftTranslation: z.string().trim().max(8000).optional(),
});

aiRouter.post('/compare', async (req: AuthedRequest, res: Response) => {
  try {
    assertApiKey();
    const parsed = compareSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid comparison input.' });
      return;
    }
    const { sourceText, sourceLang, targetLang, draftTranslation } = parsed.data;
    const targetName = getLanguageName(targetLang);
    const glossaryMatches = findMatchingGlossary(req.user?.id, sourceText, sourceLang, targetLang, true);
    const glossaryBlock = formatGlossaryInstruction(glossaryMatches);

    const prompt = [
      `Source text (${sourceLang === 'auto' ? 'auto-detect' : getLanguageName(sourceLang)}):`,
      sourceText,
      `Target language: ${targetName}`,
      draftTranslation ? `\nUser draft translation to evaluate:\n${draftTranslation}` : '',
      glossaryBlock,
      'Provide 3 distinct translation alternatives (Literal/Faithful, Natural/Idiomatic, Formal/Executive), explain differences, check for missing meaning or inconsistent terminology in the draft (if provided), and evaluate glossary compliance.',
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: TEXT_MODEL,
        system_instruction: 'You are a senior translation quality analyst and comparative linguist.',
        input: prompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              detectedLang: { type: 'string', description: 'ISO 639-1 code of the detected source language, e.g. en, ta, hi, fr' },
              alternatives: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    translation: { type: 'string' },
                    strengths: { type: 'string' },
                    contextNote: { type: 'string' },
                  },
                  required: ['label', 'translation', 'strengths', 'contextNote'],
                },
              },
              missingMeaning: { type: 'array', items: { type: 'string' } },
              inconsistentTerms: { type: 'array', items: { type: 'string' } },
              suggestedImprovements: { type: 'string' },
              summaryExplanation: { type: 'string' },
            },
            required: ['detectedLang', 'alternatives', 'missingMeaning', 'inconsistentTerms', 'suggestedImprovements', 'summaryExplanation'],
          },
        },
        store: false,
      })
    );

    const data = safeJsonParse<{
      detectedLang: string;
      alternatives: Array<{ label: string; translation: string; strengths: string; contextNote: string }>;
      missingMeaning: string[];
      inconsistentTerms: string[];
      suggestedImprovements: string;
      summaryExplanation: string;
    }>(interaction.output_text, 'comparison');

    const glossaryCompliance = glossaryMatches.map((g) => ({
      term: g.term,
      preferred: g.preferred,
      respected: draftTranslation
        ? draftTranslation.toLowerCase().includes(g.preferred.toLowerCase())
        : data.alternatives.some((a) => a.translation.toLowerCase().includes(g.preferred.toLowerCase())),
    }));

    if (req.user) {
      logActivity(req.user.id, 'compare', `Compared translation alternatives into ${targetName}`);
    }

    res.json({
      sourceText,
      detectedLang: data.detectedLang,
      targetLang,
      alternatives: data.alternatives,
      draftAnalysis: draftTranslation
        ? {
            missingMeaning: data.missingMeaning,
            inconsistentTerms: data.inconsistentTerms,
            suggestedImprovements: data.suggestedImprovements,
          }
        : undefined,
      glossaryCompliance,
      summaryExplanation: data.summaryExplanation,
    });
  } catch (err) {
    const info = formatGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 3. Image Translator (OCR)
aiRouter.post('/ocr', imageUpload.single('image'), async (req: AuthedRequest, res: Response) => {
  try {
    assertApiKey();
    if (!req.file) {
      res.status(400).json({ error: 'Please upload an image file (JPG, PNG, or WEBP).' });
      return;
    }
    const uploadedFile = req.file;
    const targetLang = typeof req.body.targetLang === 'string' ? req.body.targetLang : 'en';
    const targetName = getLanguageName(targetLang);
    const base64 = uploadedFile.buffer.toString('base64');
    const imageMime = uploadedFile.mimetype === 'image/jpg' ? 'image/jpeg' : uploadedFile.mimetype;

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: TEXT_MODEL,
        system_instruction:
          `You are an OCR and visual document translator. Extract all visible text faithfully from the image, identify approximate region positions (percentage coordinates 0-100 for top, left, width, height) for detected blocks, detect the original language, assess image readability honestly, and translate the extracted text into ${targetName}. If no readable text is present, set readability to "unreadable" and explain clearly.`,
        input: [
          {
            type: 'image',
            mime_type: imageMime,
            data: base64,
          },
          {
            type: 'text',
            text: `Extract text, detect language, locate key text regions, and translate into ${targetName}.`,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              extractedText: { type: 'string' },
              translatedText: { type: 'string' },
              detectedLang: { type: 'string' },
              detectedLangName: { type: 'string' },
              readability: { type: 'string', enum: ['clear', 'partial', 'unreadable'] },
              qualityNote: { type: 'string' },
              regions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    text: { type: 'string' },
                    top: { type: 'number' },
                    left: { type: 'number' },
                    width: { type: 'number' },
                    height: { type: 'number' },
                  },
                  required: ['text', 'top', 'left', 'width', 'height'],
                },
              },
            },
            required: ['extractedText', 'translatedText', 'detectedLang', 'detectedLangName', 'readability', 'qualityNote', 'regions'],
          },
        },
        store: false,
      })
    );

    const data = safeJsonParse(interaction.output_text, 'OCR result');
    if (req.user) {
      logActivity(req.user.id, 'ocr', `Image OCR translated "${req.file.originalname}" → ${targetName}`);
    }
    res.json({
      filename: req.file.originalname,
      targetLang,
      ...(data as Record<string, unknown>),
    });
  } catch (err) {
    const info = formatGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 4. Smart Document Translator (PDF, DOCX, TXT)
aiRouter.post('/document', docUpload.single('document'), async (req: AuthedRequest, res: Response) => {
  try {
    assertApiKey();
    if (!req.file) {
      res.status(400).json({ error: 'Please upload a PDF, DOCX, or TXT document.' });
      return;
    }
    const targetLang = typeof req.body.targetLang === 'string' ? req.body.targetLang : 'en';
    const tone = typeof req.body.tone === 'string' ? req.body.tone : 'standard';
    const targetName = getLanguageName(targetLang);
    const lowerName = req.file.originalname.toLowerCase();
    const fileType: 'pdf' | 'docx' | 'txt' = lowerName.endsWith('.pdf')
      ? 'pdf'
      : lowerName.endsWith('.docx')
        ? 'docx'
        : 'txt';

    let detectedLang = 'auto';
    let detectedLangName = 'Auto-detected';
    let pages: Array<{ pageNumber: number; originalText: string; translatedText: string }> = [];

    if (fileType === 'pdf') {
      const base64Pdf = req.file.buffer.toString('base64');
      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: TEXT_MODEL,
          system_instruction:
            `You are a professional document translator with OCR capability for scanned PDFs. Process every single page without skipping any page. Preserve headings, paragraph breaks, and markdown-style tables where present. Translate into ${targetName} in a ${tone} tone.`,
          input: [
            {
              type: 'document',
              mime_type: 'application/pdf',
              data: base64Pdf,
            },
            {
              type: 'text',
              text: `Extract and translate every page of this PDF into ${targetName}, preserving headings and tables.`,
            },
          ],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                detectedLang: { type: 'string' },
                detectedLangName: { type: 'string' },
                pages: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      pageNumber: { type: 'integer' },
                      originalText: { type: 'string' },
                      translatedText: { type: 'string' },
                    },
                    required: ['pageNumber', 'originalText', 'translatedText'],
                  },
                },
              },
              required: ['detectedLang', 'detectedLangName', 'pages'],
            },
          },
          store: false,
        })
      );
      const parsedPdf = safeJsonParse<{
        detectedLang: string;
        detectedLangName: string;
        pages: Array<{ pageNumber: number; originalText: string; translatedText: string }>;
      }>(interaction.output_text, 'PDF translation');
      detectedLang = parsedPdf.detectedLang;
      detectedLangName = parsedPdf.detectedLangName;
      pages = parsedPdf.pages;
    } else {
      let extractedText = '';
      if (fileType === 'docx') {
        const result = await mammoth.extractRawText({ buffer: req.file.buffer });
        extractedText = result.value || '';
      } else {
        extractedText = req.file.buffer.toString('utf8');
      }
      if (!extractedText.trim()) {
        res.status(400).json({ error: 'The uploaded document appears to be empty or unreadable.' });
        return;
      }

      const glossaryMatches = findMatchingGlossary(req.user?.id, extractedText, 'auto', targetLang, true);
      const glossaryBlock = formatGlossaryInstruction(glossaryMatches);
      const chunks = splitIntoChunks(extractedText.trim(), 3200);
      for (let i = 0; i < chunks.length; i += 1) {
        const chunk = chunks[i];
        const interaction = await withRetry(() =>
          ai.interactions.create({
            model: TEXT_MODEL,
            system_instruction: `Translate document section ${i + 1} of ${chunks.length} into ${targetName} in a ${tone} tone. Preserve headings, list structure, paragraph breaks, and table layout.${glossaryBlock}`,
            input: chunk,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  detectedLang: { type: 'string' },
                  detectedLangName: { type: 'string' },
                  translatedText: { type: 'string' },
                },
                required: ['detectedLang', 'detectedLangName', 'translatedText'],
              },
            },
            generation_config: { thinking_level: 'low' },
            store: false,
          })
        );
        const parsedSection = safeJsonParse<{
          detectedLang: string;
          detectedLangName: string;
          translatedText: string;
        }>(interaction.output_text, `section ${i + 1}`);
        if (i === 0) {
          detectedLang = parsedSection.detectedLang;
          detectedLangName = parsedSection.detectedLangName;
        }
        pages.push({
          pageNumber: i + 1,
          originalText: chunk,
          translatedText: parsedSection.translatedText,
        });
      }
    }

    const fullOriginal = pages.map((p) => p.originalText).join('\n\n');
    const fullTranslated = pages.map((p) => p.translatedText).join('\n\n');

    if (req.user) {
      const db = loadDb();
      db.documents.unshift({
        id: makeId('doc'),
        userId: req.user.id,
        filename: req.file.originalname,
        fileType,
        fileSizeBytes: req.file.size,
        detectedLang,
        targetLang,
        pagesCount: pages.length,
        translatedPreview: fullTranslated.slice(0, 600),
        createdAt: new Date().toISOString(),
      });
      saveDb(db);
      logActivity(
        req.user.id,
        'document',
        `Translated document "${req.file.originalname}" (${pages.length} ${fileType === 'pdf' ? 'pages' : 'sections'}) → ${targetName}`
      );
    }

    res.json({
      filename: req.file.originalname,
      fileType,
      fileSizeBytes: req.file.size,
      detectedLang,
      detectedLangName,
      targetLang,
      pagesCount: pages.length,
      pages,
      fullOriginal,
      fullTranslated,
    });
  } catch (err) {
    const info = formatGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

aiRouter.post('/document/export-docx', async (req: AuthedRequest, res: Response) => {
  try {
    const parsed = z
      .object({
        filename: z.string().trim().min(1).max(160).default('translated-document'),
        title: z.string().trim().max(200).optional(),
        content: z.string().min(1).max(250000),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid DOCX export content.' });
      return;
    }

    const blocks = parsed.data.content.split(/\n{2,}/);
    const docChildren: Paragraph[] = [];
    if (parsed.data.title) {
      docChildren.push(
        new Paragraph({
          text: parsed.data.title,
          heading: HeadingLevel.TITLE,
          spacing: { after: 280 },
        })
      );
    }
    for (const block of blocks) {
      const trimmed = block.trim();
      if (!trimmed) continue;
      if (trimmed.startsWith('# ')) {
        docChildren.push(
          new Paragraph({
            text: trimmed.replace(/^#\s+/, ''),
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 240, after: 120 },
          })
        );
      } else if (trimmed.startsWith('## ')) {
        docChildren.push(
          new Paragraph({
            text: trimmed.replace(/^##\s+/, ''),
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 200, after: 100 },
          })
        );
      } else {
        const lines = trimmed.split('\n');
        docChildren.push(
          new Paragraph({
            spacing: { after: 140 },
            children: lines.flatMap((line, idx) =>
              idx === 0
                ? [new TextRun({ text: line })]
                : [new TextRun({ text: line, break: 1 })]
            ),
          })
        );
      }
    }

    const doc = new Document({ sections: [{ properties: {}, children: docChildren }] });
    const buffer = await Packer.toBuffer(doc);
    const safeName = parsed.data.filename.replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/\.docx$/i, '');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName || 'translated'}.docx"`);
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to generate DOCX file.' });
  }
});

// 5. AI Writing Studio & Email Writer
const writingSchema = z.object({
  mode: z.enum([
    'grammar',
    'spelling',
    'rewrite',
    'improve',
    'summarize',
    'tone',
    'professional',
    'academic',
    'casual',
    'formal',
    'friendly',
    'email',
    'email-reply',
    'email-subject',
    'message',
    'translate-tone',
  ]),
  text: z.string().trim().min(1, 'Please enter text or instructions.').max(16000),
  targetLang: z.string().trim().min(2).max(10).default('en'),
  tone: z.string().trim().max(40).default('professional'),
  recipient: z.string().trim().max(120).optional(),
  context: z.string().trim().max(600).optional(),
});

aiRouter.post('/writing', async (req: AuthedRequest, res: Response) => {
  try {
    assertApiKey();
    const parsed = writingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid writing request.' });
      return;
    }
    const { mode, text, targetLang, tone, recipient, context } = parsed.data;
    const langName = getLanguageName(targetLang);

    const modeInstructions: Record<string, string> = {
      grammar: `Correct all grammar, agreement, punctuation, and sentence structure errors in ${langName}.`,
      spelling: `Fix all spelling and typographical mistakes in ${langName} while preserving style.`,
      rewrite: `Rewrite clearly and naturally in ${langName} with a ${tone} tone.`,
      improve: `Elevate clarity, flow, conciseness, and vocabulary of this paragraph in ${langName}.`,
      summarize: `Provide a crisp, faithful summary in ${langName}, keeping key facts and action items.`,
      tone: `Convert this text into a ${tone} tone in ${langName} without altering core meaning.`,
      professional: `Polish into crisp executive professional writing in ${langName}.`,
      academic: `Rewrite in rigorous, scholarly academic register in ${langName}.`,
      casual: `Rewrite in relaxed, natural everyday speech in ${langName}.`,
      formal: `Rewrite in polite, official formal register in ${langName}.`,
      friendly: `Rewrite in warm, approachable, friendly language in ${langName}.`,
      email: `Write a complete, well-structured email in ${langName} with a ${tone} tone${recipient ? ` addressed to ${recipient}` : ''}. Include a suggested subject line.`,
      'email-reply': `Draft a thoughtful, clear reply email in ${langName} with a ${tone} tone to the incoming email provided. Include a subject line.`,
      'email-subject': `Generate 5 strong, concise subject lines in ${langName} with a ${tone} tone.`,
      message: `Write a clear, concise message in ${langName} with a ${tone} tone${recipient ? ` for ${recipient}` : ''}.`,
      'translate-tone': `Translate this text into ${langName} while strictly preserving the ${tone} tone and emotional intent.`,
    };

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: TEXT_MODEL,
        system_instruction: `You are LinguaBridge AI's multilingual writing studio. ${modeInstructions[mode]} ${context ? `Context: ${context}` : ''}`,
        input: text,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              subjectLine: { type: 'string' },
              output: { type: 'string' },
              highlights: { type: 'array', items: { type: 'string' }, description: 'Key edits, grammar fixes, or style improvements made' },
              alternateSubjects: { type: 'array', items: { type: 'string' } },
            },
            required: ['output', 'highlights'],
          },
        },
        generation_config: { thinking_level: 'low' },
        store: false,
      })
    );

    const data = safeJsonParse(interaction.output_text, 'writing output');
    if (req.user) {
      logActivity(req.user.id, 'writing', `Writing studio (${mode}) in ${langName}`);
    }
    res.json(data);
  } catch (err) {
    const info = formatGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 6. Multilingual AI Chatbot
const chatSchema = z.object({
  conversationId: z.string().optional(),
  message: z.string().trim().min(1, 'Please enter a message.').max(6000),
  mode: z.enum(['general', 'translate', 'explain', 'summarize', 'grammar']).default('general'),
  replyLang: z.string().trim().max(10).default('auto'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(6000),
      })
    )
    .max(20)
    .optional(),
});

aiRouter.post('/chat', async (req: AuthedRequest, res: Response) => {
  try {
    assertApiKey();
    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid chat request.' });
      return;
    }
    const { conversationId, message, mode, replyLang, history = [] } = parsed.data;

    const modeGuide: Record<string, string> = {
      general: 'Act as a helpful multilingual AI assistant. Detect the user language and respond naturally in that language unless asked otherwise.',
      translate: 'Focus on translating the user input accurately with brief helpful nuance notes.',
      explain: 'Explain words, idioms, grammar, or sentences clearly with examples.',
      summarize: 'Summarize the user text concisely with clear takeaways.',
      grammar: 'Check grammar, show the corrected text, and briefly explain each fix.',
    };

    const langDirective =
      replyLang && replyLang !== 'auto'
        ? `Always respond in ${getLanguageName(replyLang)}.`
        : 'Detect the user’s language and reply in the same language.';

    const inputSteps = [
      ...history.slice(-12).map((h) =>
        h.role === 'user'
          ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: h.content }] }
          : { type: 'model_output' as const, content: [{ type: 'text' as const, text: h.content }] }
      ),
      { type: 'user_input' as const, content: [{ type: 'text' as const, text: message }] },
    ];

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: TEXT_MODEL,
        system_instruction: `You are LinguaBridge AI Assistant. ${modeGuide[mode]} ${langDirective} Keep formatting clean and easy to read.`,
        input: inputSteps,
        store: false,
      })
    );

    const reply = interaction.output_text?.trim() || '';
    if (!reply) {
      throw new Error('The AI assistant returned an empty response. Please try again.');
    }

    let activeConversationId = conversationId;
    if (req.user) {
      const db = loadDb();
      let conv = conversationId
        ? db.conversations.find((c) => c.id === conversationId && c.userId === req.user!.id)
        : undefined;
      const now = new Date().toISOString();
      if (!conv) {
        conv = {
          id: makeId('cnv'),
          userId: req.user.id,
          title: message.slice(0, 48) + (message.length > 48 ? '…' : ''),
          mode,
          targetLang: replyLang,
          messages: [],
          createdAt: now,
          updatedAt: now,
        };
        db.conversations.unshift(conv);
      }
      conv.messages.push(
        { id: makeId('msg'), role: 'user', content: message, mode, createdAt: now },
        { id: makeId('msg'), role: 'assistant', content: reply, mode, createdAt: new Date().toISOString() }
      );
      conv.updatedAt = new Date().toISOString();
      activeConversationId = conv.id;
      saveDb(db);
      logActivity(req.user.id, 'chat', `Chat (${mode}): "${message.slice(0, 50)}"`);
    }

    res.json({ reply, conversationId: activeConversationId });
  } catch (err) {
    const info = formatGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 7. Smart Dictionary
const dictSchema = z.object({
  word: z.string().trim().min(1, 'Please enter a word or phrase.').max(100),
  sourceLang: z.string().trim().min(2).max(10).default('auto'),
  targetLang: z.string().trim().min(2).max(10).default('ta'),
});

aiRouter.post('/dictionary', async (req: AuthedRequest, res: Response) => {
  try {
    assertApiKey();
    const parsed = dictSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid dictionary lookup.' });
      return;
    }
    const { word, sourceLang, targetLang } = parsed.data;
    const targetName = getLanguageName(targetLang);

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: TEXT_MODEL,
        system_instruction: `You are LinguaBridge AI's authoritative multilingual lexicon. Provide a complete dictionary entry for the word/expression translated into ${targetName}.`,
        input: `Word: "${word}" (Source hint: ${sourceLang === 'auto' ? 'auto-detect' : getLanguageName(sourceLang)}, Target language: ${targetName}).`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              word: { type: 'string' },
              detectedLang: { type: 'string', description: 'ISO 639-1 code of the detected source language, e.g. en, ta, hi, fr' },
              translation: { type: 'string' },
              pronunciation: { type: 'string' },
              partOfSpeech: { type: 'string' },
              meaning: { type: 'string' },
              contextualMeaning: { type: 'string' },
              synonyms: { type: 'array', items: { type: 'string' } },
              antonyms: { type: 'array', items: { type: 'string' } },
              relatedWords: { type: 'array', items: { type: 'string' } },
              exampleSentences: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    source: { type: 'string' },
                    translation: { type: 'string' },
                  },
                  required: ['source', 'translation'],
                },
              },
              usageExplanation: { type: 'string' },
            },
            required: [
              'word',
              'detectedLang',
              'translation',
              'pronunciation',
              'partOfSpeech',
              'meaning',
              'contextualMeaning',
              'synonyms',
              'antonyms',
              'relatedWords',
              'exampleSentences',
              'usageExplanation',
            ],
          },
        },
        generation_config: { thinking_level: 'low' },
        store: false,
      })
    );

    const data = safeJsonParse<Record<string, unknown>>(interaction.output_text, 'dictionary entry');
    res.json({ ...data, targetLang });
  } catch (err) {
    const info = formatGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 8. Language Learning Center endpoints
aiRouter.post('/learning/vocabulary', async (req: AuthedRequest, res: Response) => {
  try {
    assertApiKey();
    const parsed = z
      .object({
        targetLang: z.string().min(2).max(10).default('ta'),
        level: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
        topic: z.string().trim().max(80).default('Everyday Communication'),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid vocabulary request.' });
      return;
    }
    const { targetLang, level, topic } = parsed.data;
    const langName = getLanguageName(targetLang);

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: TEXT_MODEL,
        system_instruction: `Create 6 authentic daily vocabulary cards for learners studying ${langName} from English at the ${level} level focusing on "${topic}".`,
        input: `Generate 6 ${level} ${langName} vocabulary items with pronunciation, meaning, and example sentences.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              words: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    term: { type: 'string' },
                    transliteration: { type: 'string' },
                    translation: { type: 'string' },
                    partOfSpeech: { type: 'string' },
                    meaning: { type: 'string' },
                    example: { type: 'string' },
                    exampleTranslation: { type: 'string' },
                  },
                  required: ['term', 'transliteration', 'translation', 'partOfSpeech', 'meaning', 'example', 'exampleTranslation'],
                },
              },
            },
            required: ['words'],
          },
        },
        generation_config: { thinking_level: 'low' },
        store: false,
      })
    );
    res.json(safeJsonParse(interaction.output_text, 'vocabulary list'));
  } catch (err) {
    const info = formatGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

aiRouter.post('/learning/quiz', async (req: AuthedRequest, res: Response) => {
  try {
    assertApiKey();
    const parsed = z
      .object({
        targetLang: z.string().min(2).max(10).default('ta'),
        level: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
        quizType: z.enum(['mcq', 'fill-blank', 'matching', 'sentence-completion']).default('mcq'),
        topic: z.string().trim().max(80).default('Core Vocabulary'),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid quiz request.' });
      return;
    }
    const { targetLang, level, quizType, topic } = parsed.data;
    const langName = getLanguageName(targetLang);

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: TEXT_MODEL,
        system_instruction: `Create a 5-question ${quizType} interactive quiz for English speakers learning ${langName} at ${level} level on "${topic}". Always provide 4 concise options, the exact matching correctAnswer string, and a short clear explanation.`,
        input: `Generate 5 ${quizType} questions for ${level} ${langName}.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    prompt: { type: 'string' },
                    options: { type: 'array', items: { type: 'string' } },
                    correctAnswer: { type: 'string' },
                    explanation: { type: 'string' },
                  },
                  required: ['id', 'prompt', 'options', 'correctAnswer', 'explanation'],
                },
              },
            },
            required: ['questions'],
          },
        },
        generation_config: { thinking_level: 'low' },
        store: false,
      })
    );
    res.json(safeJsonParse(interaction.output_text, 'quiz'));
  } catch (err) {
    const info = formatGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

aiRouter.post('/learning/grammar', async (req: AuthedRequest, res: Response) => {
  try {
    assertApiKey();
    const parsed = z
      .object({
        targetLang: z.string().min(2).max(10).default('ta'),
        level: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
        topic: z.string().trim().max(100).default('Essential Sentence Structure'),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid grammar lesson request.' });
      return;
    }
    const { targetLang, level, topic } = parsed.data;
    const langName = getLanguageName(targetLang);

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: TEXT_MODEL,
        system_instruction: `Create a structured grammar lesson for English speakers learning ${langName} (${level}) on "${topic}". Include rules, 4 clear examples, and 3 practice exercises with explanations.`,
        input: `Write the grammar lesson for ${langName} (${level}): ${topic}.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              summary: { type: 'string' },
              rules: { type: 'array', items: { type: 'string' } },
              examples: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    target: { type: 'string' },
                    transliteration: { type: 'string' },
                    english: { type: 'string' },
                    note: { type: 'string' },
                  },
                  required: ['target', 'transliteration', 'english', 'note'],
                },
              },
              exercises: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    question: { type: 'string' },
                    answer: { type: 'string' },
                    explanation: { type: 'string' },
                  },
                  required: ['question', 'answer', 'explanation'],
                },
              },
            },
            required: ['title', 'summary', 'rules', 'examples', 'exercises'],
          },
        },
        generation_config: { thinking_level: 'low' },
        store: false,
      })
    );
    res.json(safeJsonParse(interaction.output_text, 'grammar lesson'));
  } catch (err) {
    const info = formatGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

aiRouter.post('/learning/pronunciation', async (req: AuthedRequest, res: Response) => {
  try {
    assertApiKey();
    const parsed = z
      .object({
        targetPhrase: z.string().trim().min(1).max(400),
        spokenTranscript: z.string().trim().min(1).max(400),
        targetLang: z.string().min(2).max(10).default('ta'),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Both target phrase and spoken transcript are required.' });
      return;
    }
    const langName = getLanguageName(parsed.data.targetLang);
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: TEXT_MODEL,
        system_instruction: `You are a ${langName} pronunciation coach. Compare the learner's recognized speech transcript against the target phrase honestly, accounting for minor speech-to-text spelling variants. Provide an accuracy score (0-100), clear feedback, and practical tips.`,
        input: `Target phrase: "${parsed.data.targetPhrase}"\nRecognized speech: "${parsed.data.spokenTranscript}"`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              accuracyPercent: { type: 'integer' },
              assessment: { type: 'string' },
              tips: { type: 'array', items: { type: 'string' } },
              syllableGuide: { type: 'string' },
            },
            required: ['accuracyPercent', 'assessment', 'tips', 'syllableGuide'],
          },
        },
        generation_config: { thinking_level: 'low' },
        store: false,
      })
    );
    res.json(safeJsonParse(interaction.output_text, 'pronunciation evaluation'));
  } catch (err) {
    const info = formatGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 9. SRT Subtitle Translator
function parseSrt(raw: string): SubtitleCue[] {
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return [];
  const blocks = normalized.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trimEnd());
    if (lines.length < 3) continue;
    const index = Number.parseInt(lines[0].trim(), 10);
    const timestamp = lines[1].trim();
    if (!Number.isFinite(index) || !/^\d{2}:\d{2}:\d{2},\d{3}\s*-->\s*\d{2}:\d{2}:\d{2},\d{3}/.test(timestamp)) {
      continue;
    }
    cues.push({
      index,
      timestamp,
      text: lines.slice(2).join('\n'),
    });
  }
  return cues;
}

aiRouter.post('/subtitle', async (req: AuthedRequest, res: Response) => {
  try {
    assertApiKey();
    const parsed = z
      .object({
        srtContent: z.string().trim().min(1, 'Please upload or paste SRT subtitle content.').max(200000),
        targetLang: z.string().trim().min(2).max(10),
        tone: z.string().trim().max(40).default('standard'),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid subtitle input.' });
      return;
    }
    const cues = parseSrt(parsed.data.srtContent);
    if (cues.length === 0) {
      res.status(400).json({
        error: 'No valid SRT cues found. Ensure format uses numeric index, "HH:MM:SS,mmm --> HH:MM:SS,mmm" timestamps, and subtitle text.',
      });
      return;
    }
    if (cues.length > 250) {
      res.status(400).json({ error: 'Maximum 250 subtitle cues per batch translation.' });
      return;
    }

    const targetName = getLanguageName(parsed.data.targetLang);
    const batchSize = 35;
    const translatedCues: SubtitleCue[] = [];

    for (let i = 0; i < cues.length; i += batchSize) {
      const batch = cues.slice(i, i + batchSize);
      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: TEXT_MODEL,
          system_instruction: `Translate each subtitle cue text into natural ${targetName} (${parsed.data.tone} tone) suitable for on-screen readability. Return the exact same number of cues with matching index numbers. Preserve line breaks inside multi-line cues where helpful. Do NOT alter cue indices.`,
          input: JSON.stringify(batch.map((c) => ({ index: c.index, text: c.text }))),
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                items: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      index: { type: 'integer' },
                      translatedText: { type: 'string' },
                    },
                    required: ['index', 'translatedText'],
                  },
                },
              },
              required: ['items'],
            },
          },
          generation_config: { thinking_level: 'low' },
          store: false,
        })
      );
      const result = safeJsonParse<{ items: Array<{ index: number; translatedText: string }> }>(
        interaction.output_text,
        'subtitle translation'
      );
      const map = new Map(result.items.map((x) => [x.index, x.translatedText]));
      for (const c of batch) {
        translatedCues.push({
          ...c,
          translatedText: map.get(c.index) ?? c.text,
        });
      }
    }

    // Reconstruct exact SRT preserving original indices and timestamps verbatim
    const translatedSrt = translatedCues
      .map((c) => `${c.index}\n${c.timestamp}\n${c.translatedText}`)
      .join('\n\n');

    if (req.user) {
      logActivity(req.user.id, 'subtitle', `Translated ${translatedCues.length} subtitle cues → ${targetName}`);
    }

    res.json({
      cueCount: translatedCues.length,
      targetLang: parsed.data.targetLang,
      cues: translatedCues,
      translatedSrt,
    });
  } catch (err) {
    const info = formatGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 10. Gemini Text-to-Speech (v1beta)
const ttsSchema = z.object({
  text: z.string().trim().min(1).max(3000),
  voice: z.enum(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']).default('Kore'),
  languageCode: z.string().trim().min(2).max(16).optional(),
  style: z.string().trim().max(120).optional(),
});

aiRouter.post('/tts', async (req: AuthedRequest, res: Response) => {
  try {
    assertApiKey();
    const parsed = ttsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid speech synthesis request.' });
      return;
    }

    const { text, voice, languageCode, style } = parsed.data;
    const interaction = await withRetry(() =>
      audioAi.interactions.create({
        model: TTS_MODEL,
        input: [
          {
            type: 'text',
            text,
            ...(style
              ? {
                  annotations: [{ type: 'speech_metadata' as const, style }],
                }
              : {}),
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              ...(languageCode ? { language: languageCode } : {}),
              voice,
            },
          ],
        },
        store: false,
      })
    );

    const audio = interaction.output_audio;
    if (!audio?.data) {
      throw new Error('Speech synthesis did not return audio data.');
    }
    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
      voice,
    });
  } catch (err) {
    const info = formatGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 11. Gemini Audio Transcription (v1beta)
aiRouter.post('/transcribe', audioUpload.single('audio'), async (req: AuthedRequest, res: Response) => {
  try {
    assertApiKey();
    if (!req.file) {
      res.status(400).json({ error: 'Please provide an audio recording to transcribe.' });
      return;
    }
    const base64Audio = req.file.buffer.toString('base64');
    const mimeType = req.file.mimetype === 'video/webm' ? 'audio/webm' : req.file.mimetype;

    const interaction = await withRetry(() =>
      audioAi.interactions.create({
        model: TRANSCRIBE_MODEL,
        input: [
          {
            type: 'audio',
            data: base64Audio,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text: 'Transcribe this audio verbatim in its original spoken language.',
          },
        ],
        store: false,
      })
    );

    const transcript = interaction.output_text?.trim() || '';
    res.json({ transcript });
  } catch (err) {
    const info = formatGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});
