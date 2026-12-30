import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '12mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const IMAGE_KEYS = [
  'planter_stand',
  'desk_organizer',
  'wall_hanging',
  'bottle_lamp',
  'cable_organizer',
  'bird_feeder',
] as const;

const MATERIAL_CATEGORIES = [
  'Plastic',
  'Cardboard',
  'Fabric',
  'Glass',
  'Metal',
  'Paper',
  'Wood',
  'E-Waste',
  'Rubber',
  'Ceramic',
  'Organic',
  'Tetra Pak',
] as const;

const WASTE_ACTIONS = [
  'Reuse',
  'Repair',
  'Recycle',
  'Compost',
  'Special Disposal',
] as const;

const IDEA_ACTION_TYPES = ['Reuse', 'Repair', 'Utility', 'Upcycle'] as const;

const FAST_MODEL = 'gemini-3.5-flash-lite';
const wasteLookupCache = new Map<string, unknown>();
const MAX_CACHE_ENTRIES = 150;

function sanitizeString(value: unknown, fallback = '', max = 200): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, max);
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, app: 'ReLife', model: FAST_MODEL });
});

app.post('/api/detect-material', async (req, res) => {
  try {
    const rawImage = req.body?.imageBase64;
    const mimeType = sanitizeString(req.body?.mimeType, 'image/jpeg', 60);

    if (!rawImage || typeof rawImage !== 'string') {
      res.status(400).json({ error: 'Please upload a valid image file.' });
      return;
    }

    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(mimeType)) {
      res.status(400).json({ error: 'Unsupported image format. Please use JPEG, PNG, or WebP.' });
      return;
    }

    const base64Data = rawImage.includes(',') ? rawImage.split(',')[1] : rawImage;

    const interaction = await ai.interactions.create({
      model: FAST_MODEL,
      system_instruction:
        'Fast material classifier for ReLife. Identify the primary material, pick enum values strictly, flag contamination, include resin/code, and give 1 practical non-craft reuse idea. Max 10 words per short string.',
      input: [
        {
          type: 'image',
          mime_type: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
          data: base64Data,
        },
        {
          type: 'text',
          text: 'Classify item with max 3 short prepSteps and max 2 alternatives.',
        },
      ],
      generation_config: { thinking_level: 'minimal' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            itemName: { type: 'string' },
            category: { type: 'string', enum: [...MATERIAL_CATEGORIES] },
            subType: { type: 'string' },
            resinOrCode: { type: 'string', description: 'e.g. PET #1, HDPE #2, PAP 20, ALU 41, WEEE, or N/A.' },
            estimatedWeightGrams: { type: 'number' },
            suggestedQuantity: { type: 'number' },
            condition: { type: 'string', enum: ['Clean', 'Needs Wash', 'Cut/Scrap'] },
            confidence: { type: 'number' },
            bestAction: { type: 'string', enum: [...WASTE_ACTIONS] },
            binStream: { type: 'string', description: 'e.g. Dry Recycling Bin, Organics / Compost, E-Waste Drop-Off, Household Reuse, Hazardous Collection.' },
            recyclability: {
              type: 'string',
              enum: ['Widely Recyclable', 'Check Local Drop-Off', 'Compostable', 'Non-Recyclable', 'Hazardous / Special'],
            },
            prepTip: { type: 'string' },
            prepSteps: {
              type: 'array',
              items: { type: 'string' },
            },
            contaminationWarning: { type: 'string' },
            decompositionYears: { type: 'string', description: 'e.g. ~450 years, 2–5 months, 1,000+ years.' },
            directReuseIdea: { type: 'string', description: 'Practical non-craft reuse or repair suggestion.' },
            reusabilityNote: { type: 'string' },
            alternatives: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  itemName: { type: 'string' },
                  category: { type: 'string', enum: [...MATERIAL_CATEGORIES] },
                  confidence: { type: 'number' },
                },
                required: ['itemName', 'category', 'confidence'],
              },
            },
          },
          required: [
            'itemName',
            'category',
            'subType',
            'resinOrCode',
            'estimatedWeightGrams',
            'suggestedQuantity',
            'condition',
            'confidence',
            'bestAction',
            'binStream',
            'recyclability',
            'prepTip',
            'prepSteps',
            'contaminationWarning',
            'decompositionYears',
            'directReuseIdea',
            'reusabilityNote',
            'alternatives',
          ],
        },
      },
    });

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      res.status(502).json({ error: 'The model did not return a material classification. Try a clearer photo.' });
      return;
    }

    res.json(JSON.parse(jsonText));
  } catch (err: unknown) {
    console.error('detect-material error:', err);
    const message = err instanceof Error ? err.message : 'Unable to analyze the image right now.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/waste-lookup', async (req, res) => {
  try {
    const itemQuery = sanitizeString(req.body?.query, '', 140);
    if (!itemQuery) {
      res.status(400).json({ error: 'Enter an item name to check how to reuse or recycle it.' });
      return;
    }

    const cacheKey = itemQuery.toLowerCase().replace(/\s+/g, ' ');
    const cached = wasteLookupCache.get(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const interaction = await ai.interactions.create({
      model: FAST_MODEL,
      system_instruction:
        'ReLife waste-sorting advisor. Return concise waste-hierarchy guidance (Reuse, Repair, Recycle, Compost, or Special Disposal), bin stream, resin/code, max 3 short prepSteps, contamination warning, and 1 practical non-craft reuse option. Keep every field brief.',
      input: `Item: "${itemQuery}"`,
      generation_config: { thinking_level: 'minimal' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            itemName: { type: 'string' },
            category: { type: 'string', enum: [...MATERIAL_CATEGORIES] },
            resinOrCode: { type: 'string' },
            bestAction: { type: 'string', enum: [...WASTE_ACTIONS] },
            binStream: { type: 'string' },
            recyclability: {
              type: 'string',
              enum: ['Widely Recyclable', 'Check Local Drop-Off', 'Compostable', 'Non-Recyclable', 'Hazardous / Special'],
            },
            summary: { type: 'string' },
            prepSteps: {
              type: 'array',
              items: { type: 'string' },
            },
            contaminationWarning: { type: 'string' },
            reuseAlternative: { type: 'string' },
            localDropOffTip: { type: 'string' },
            decompositionYears: { type: 'string' },
            estimatedWeightGrams: { type: 'number' },
          },
          required: [
            'itemName',
            'category',
            'resinOrCode',
            'bestAction',
            'binStream',
            'recyclability',
            'summary',
            'prepSteps',
            'contaminationWarning',
            'reuseAlternative',
            'localDropOffTip',
            'decompositionYears',
            'estimatedWeightGrams',
          ],
        },
      },
    });

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      res.status(502).json({ error: 'No sorting guidance returned. Please try again.' });
      return;
    }

    const parsed = JSON.parse(jsonText);
    if (wasteLookupCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = wasteLookupCache.keys().next().value;
      if (oldestKey) wasteLookupCache.delete(oldestKey);
    }
    wasteLookupCache.set(cacheKey, parsed);
    res.json(parsed);
  } catch (err: unknown) {
    console.error('waste-lookup error:', err);
    const message = err instanceof Error ? err.message : 'Unable to look up recycling instructions right now.';
    res.status(500).json({ error: message });
  }
});

const ideasPlanCache = new Map<string, unknown>();

app.post('/api/generate-ideas', async (req, res) => {
  try {
    const materials = Array.isArray(req.body?.materials) ? req.body.materials.slice(0, 20) : [];
    const purpose = sanitizeString(req.body?.purpose, 'Waste Sorting & Recycling', 60);
    const focusMode = sanitizeString(req.body?.focusMode, 'all', 30);
    const maxTime = Number(req.body?.maxTime) || 0;
    const preferredDifficulty = sanitizeString(req.body?.preferredDifficulty, 'Any', 30);
    const availableTools = Array.isArray(req.body?.availableTools)
      ? req.body.availableTools.slice(0, 15).map((t: unknown) => sanitizeString(t, '', 40)).filter(Boolean)
      : [];

    if (materials.length === 0) {
      res.status(400).json({ error: 'Add at least one waste material to generate a plan.' });
      return;
    }

    const formattedMaterials = materials
      .map((m: { name?: unknown; category?: unknown; quantity?: unknown; unit?: unknown; condition?: unknown }) => {
        const name = sanitizeString(m?.name, 'Material', 60);
        const category = sanitizeString(m?.category, 'Other', 30);
        const qty = Number(m?.quantity) > 0 ? Number(m.quantity) : 1;
        const unit = sanitizeString(m?.unit, 'items', 16);
        const condition = sanitizeString(m?.condition, 'Clean', 20);
        return `- ${name} (${category}, ${qty} ${unit}, ${condition})`;
      })
      .join('\n');

    const cacheKey = JSON.stringify({
      m: formattedMaterials.toLowerCase(),
      p: purpose.toLowerCase(),
      f: focusMode,
      t: maxTime,
      d: preferredDifficulty,
      tl: [...availableTools].sort(),
    });
    const cachedPlan = ideasPlanCache.get(cacheKey);
    if (cachedPlan) {
      res.json(cachedPlan);
      return;
    }

    const focusGuidance: Record<string, string> = {
      reuse_repair: 'Focus on practical direct reuse, repair, and re-homing (no decorative crafts).',
      upcycle: 'Focus on functional engineering builds and practical household/workshop upcycling.',
      recycle_prep: 'Focus on disassembly, material separation, cleaning, composting, and recycling recovery.',
      all: 'Mix practical reuse, repair, functional utility, and recycling/composting prep.',
    };

    const constraints = [
      `Purpose: ${purpose}`,
      `Focus: ${focusGuidance[focusMode] || focusGuidance.all}`,
      maxTime > 0 ? `Max time: ${maxTime} min` : 'No time limit',
      preferredDifficulty && preferredDifficulty !== 'Any' ? `Difficulty: ${preferredDifficulty}` : 'Mix difficulties',
      availableTools.length > 0 ? `Tools: ${availableTools.join(', ')}` : 'Everyday tools only',
    ].join(' | ');

    const [dispositionRes, ideasRes] = await Promise.all([
      ai.interactions.create({
        model: FAST_MODEL,
        system_instruction:
          'Return a brief waste-sorting dispositionPlan: 1 concise entry per listed material with max 2 short prepChecklist steps.',
        input: `Materials:\n${formattedMaterials}`,
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              dispositionPlan: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    itemName: { type: 'string' },
                    category: { type: 'string', enum: [...MATERIAL_CATEGORIES] },
                    recommendedAction: { type: 'string', enum: [...WASTE_ACTIONS] },
                    binStream: { type: 'string' },
                    resinOrCode: { type: 'string' },
                    prepChecklist: { type: 'array', items: { type: 'string' } },
                    contaminationNote: { type: 'string' },
                    decompositionYears: { type: 'string' },
                  },
                  required: [
                    'itemName',
                    'category',
                    'recommendedAction',
                    'binStream',
                    'resinOrCode',
                    'prepChecklist',
                    'contaminationNote',
                    'decompositionYears',
                  ],
                },
              },
            },
            required: ['dispositionPlan'],
          },
        },
      }),
      ai.interactions.create({
        model: FAST_MODEL,
        system_instruction:
          'Fast ReLife engineer (complete recycling & reuse, not just crafts). Return exactly 3 ranked practical plans (3 short steps, max 2 safetyTips, ultra-brief 1-line text fields) and 2 addOneMoreHints. imageKey strictly from: planter_stand, desk_organizer, wall_hanging, bottle_lamp, cable_organizer, bird_feeder.',
        input: `Materials:\n${formattedMaterials}\nConstraints: ${constraints}`,
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              ideas: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    title: { type: 'string' },
                    summary: { type: 'string' },
                    purpose: { type: 'string' },
                    actionType: { type: 'string', enum: [...IDEA_ACTION_TYPES] },
                    imageKey: { type: 'string', enum: [...IMAGE_KEYS] },
                    difficulty: { type: 'string', enum: ['Beginner', 'Intermediate', 'Engineering'] },
                    timeMinutes: { type: 'number' },
                    matchScore: { type: 'number' },
                    utilizationPercent: { type: 'number' },
                    estimatedMassGrams: { type: 'number' },
                    estimatedCo2Grams: { type: 'number' },
                    waterSavedLiters: { type: 'number' },
                    whyItRanksHigh: { type: 'string' },
                    materialsUsed: { type: 'array', items: { type: 'string' } },
                    leftoverNotes: { type: 'string' },
                    tools: { type: 'array', items: { type: 'string' } },
                    safetyTips: { type: 'array', items: { type: 'string' } },
                    steps: { type: 'array', items: { type: 'string' } },
                    engineeringNote: { type: 'string' },
                  },
                  required: [
                    'id',
                    'title',
                    'summary',
                    'purpose',
                    'actionType',
                    'imageKey',
                    'difficulty',
                    'timeMinutes',
                    'matchScore',
                    'utilizationPercent',
                    'estimatedMassGrams',
                    'estimatedCo2Grams',
                    'waterSavedLiters',
                    'whyItRanksHigh',
                    'materialsUsed',
                    'leftoverNotes',
                    'tools',
                    'safetyTips',
                    'steps',
                    'engineeringNote',
                  ],
                },
              },
              addOneMoreHints: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    itemName: { type: 'string' },
                    category: { type: 'string', enum: [...MATERIAL_CATEGORIES] },
                    quantity: { type: 'number' },
                    unit: { type: 'string' },
                    unlocksProject: { type: 'string' },
                    benefit: { type: 'string' },
                    utilizationBoost: { type: 'number' },
                  },
                  required: [
                    'itemName',
                    'category',
                    'quantity',
                    'unit',
                    'unlocksProject',
                    'benefit',
                    'utilizationBoost',
                  ],
                },
              },
            },
            required: ['ideas', 'addOneMoreHints'],
          },
        },
      }),
    ]);

    const dispText = dispositionRes.output_text?.trim();
    const ideasText = ideasRes.output_text?.trim();
    if (!ideasText) {
      res.status(502).json({ error: 'No plan was returned. Please adjust your materials and try again.' });
      return;
    }

    const dispData = dispText ? (JSON.parse(dispText) as { dispositionPlan?: unknown[] }) : { dispositionPlan: [] };
    const ideasData = JSON.parse(ideasText) as { ideas?: unknown[]; addOneMoreHints?: unknown[] };
    const combined = {
      dispositionPlan: dispData.dispositionPlan ?? [],
      ideas: ideasData.ideas ?? [],
      addOneMoreHints: ideasData.addOneMoreHints ?? [],
    };

    if (ideasPlanCache.size >= 80) {
      const oldestKey = ideasPlanCache.keys().next().value;
      if (oldestKey) ideasPlanCache.delete(oldestKey);
    }
    ideasPlanCache.set(cacheKey, combined);

    res.json(combined);
  } catch (err: unknown) {
    console.error('generate-ideas error:', err);
    const message = err instanceof Error ? err.message : 'Unable to generate recycling and reuse plan right now.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/chat', async (req, res) => {
  try {
    const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages.slice(-20) : [];
    const context = req.body?.context as {
      materials?: Array<{ name?: unknown; category?: unknown; quantity?: unknown; unit?: unknown; condition?: unknown }>;
      purpose?: unknown;
      focusMode?: unknown;
    } | undefined;

    const validTurns: Array<{ role: 'user' | 'assistant'; text: string }> = rawMessages
      .filter(
        (m: { role?: unknown; text?: unknown }) =>
          (m?.role === 'user' || m?.role === 'assistant') &&
          typeof m?.text === 'string' &&
          m.text.trim().length > 0
      )
      .map((m: { role: 'user' | 'assistant'; text: string }) => ({
        role: m.role,
        text: m.text.trim().slice(0, 2000),
      }));

    if (validTurns.length === 0 || validTurns[validTurns.length - 1].role !== 'user') {
      res.status(400).json({ error: 'Please enter a message to ask the ReLife assistant.' });
      return;
    }

    const materialContext = Array.isArray(context?.materials) && context.materials.length > 0
      ? context.materials
          .slice(0, 20)
          .map((m) => {
            const name = sanitizeString(m?.name, 'Item', 60);
            const category = sanitizeString(m?.category, 'Other', 30);
            const qty = Number(m?.quantity) > 0 ? Number(m.quantity) : 1;
            const unit = sanitizeString(m?.unit, 'items', 16);
            const condition = sanitizeString(m?.condition, 'Clean', 20);
            return `- ${name} (${category}, ${qty} ${unit}, ${condition})`;
          })
          .join('\n')
      : 'None logged yet.';

    const purposeStr = sanitizeString(context?.purpose, 'General recycling & reuse', 60);
    const focusStr = sanitizeString(context?.focusMode, 'all', 30);

    const systemInstruction = [
      'You are the friendly, knowledgeable ReLife Assistant — a practical sustainability and first-year engineering guide inside the ReLife recycling and reusing app.',
      'Help users decide whether to Reduce, Reuse, Repair, Upcycle, Recycle, Compost, or send items to Special Disposal (like batteries, e-waste, or chemicals).',
      'Give clear, concise, actionable guidance: mention bin streams, plastic resin codes (#1–#7), prep/rinsing steps, contamination traps (e.g., greasy cardboard, loose plastic film, ceramic in glass bins), safety precautions, and real non-craft reuse alternatives.',
      'Keep replies concise (typically 2–6 short sentences or a tight bullet list) and conversational. Use plain text and simple "- " bullet lines only — avoid heavy markdown tables or walls of text.',
      'Current user workspace context:',
      `Purpose: ${purposeStr} | Pathway focus: ${focusStr}`,
      `Logged materials:\n${materialContext}`,
    ].join('\n\n');

    const inputSteps = validTurns.map((turn) => ({
      type: turn.role === 'user' ? ('user_input' as const) : ('model_output' as const),
      content: [{ type: 'text' as const, text: turn.text }],
    }));

    const wantsStream = req.headers.accept?.includes('text/event-stream') || req.body?.stream === true;

    if (wantsStream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const stream = await ai.interactions.create({
        model: FAST_MODEL,
        system_instruction: systemInstruction,
        input: inputSteps,
        generation_config: { thinking_level: 'minimal' },
        stream: true,
        store: false,
      });

      let sentAny = false;
      for await (const event of stream) {
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          sentAny = true;
          res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
        }
      }

      if (!sentAny) {
        res.write(`data: ${JSON.stringify({ error: 'The assistant returned an empty reply. Please try again.' })}\n\n`);
      }
      res.write('data: [DONE]\n\n');
      res.end();
      return;
    }

    const interaction = await ai.interactions.create({
      model: FAST_MODEL,
      system_instruction: systemInstruction,
      input: inputSteps,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'The assistant returned an empty reply. Please try again.' });
      return;
    }

    res.json({ reply });
  } catch (err: unknown) {
    console.error('chat error:', err);
    const message = err instanceof Error ? err.message : 'Unable to reach the assistant right now.';
    if (res.headersSent) {
      res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
      res.write('data: [DONE]\n\n');
      res.end();
      return;
    }
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`ReLife server running on http://localhost:${port}`);
  });
}

startServer();
