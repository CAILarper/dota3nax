import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';

type VoiceProfileId =
  | 'paladin'
  | 'berserker'
  | 'assassin'
  | 'ranger'
  | 'mage'
  | 'warlock'
  | 'announcer';

interface VoiceStudioProfile {
  voice: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  style: string;
}

const VOICE_STUDIO_PROFILES: Record<VoiceProfileId, VoiceStudioProfile> = {
  paladin: {
    voice: 'Fenrir',
    style: 'Noble, heroic, resonant medieval paladin warrior speaking Russian with honor and warmth',
  },
  berserker: {
    voice: 'Charon',
    style: 'Fierce, booming, gritty berserker warlord delivering Russian battle cries with raw fury',
  },
  assassin: {
    voice: 'Kore',
    style: 'Cold, sleek, shadowy assassin speaking Russian sharply, quietly, and dangerously',
  },
  ranger: {
    voice: 'Zephyr',
    style: 'Agile, crisp, confident archer huntress speaking Russian with bright focus and determination',
  },
  mage: {
    voice: 'Puck',
    style: 'Calm, articulate, arcane archmage speaking Russian with mystical poise and authority',
  },
  warlock: {
    voice: 'Charon',
    style: 'Deep, ominous, dark necromancer warlock speaking Russian slowly with eerie menace',
  },
  announcer: {
    voice: 'Fenrir',
    style: 'Epic, booming MOBA arena announcer speaking Russian with dramatic tournament gravitas',
  },
};

const VALID_PROFILES = new Set<string>(Object.keys(VOICE_STUDIO_PROFILES));
const TTS_MODEL = 'gemini-3.8-flash-lite-tts';
const MAX_TEXT_LENGTH = 220;
const MAX_CACHE_ENTRIES = 180;

// Dedicated module-scope audio client using v1beta as required by Gemini 3.8 TTS.
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const audioCache = new Map<string, Buffer>();
const inflightRequests = new Map<string, Promise<Buffer>>();

function setCachedAudio(key: string, buffer: Buffer) {
  if (audioCache.has(key)) {
    audioCache.delete(key);
  } else if (audioCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey !== undefined) {
      audioCache.delete(oldestKey);
    }
  }
  audioCache.set(key, buffer);
}

function getErrorStatus(err: unknown): number {
  if (typeof err === 'object' && err !== null) {
    const e = err as { status?: number; statusCode?: number; code?: number };
    const candidate = e.status ?? e.statusCode ?? e.code;
    if (typeof candidate === 'number' && candidate >= 400 && candidate < 600) {
      return candidate;
    }
  }
  return 500;
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  return 'Не удалось синтезировать озвучку.';
}

async function synthesizeSpeech(text: string, profileId: VoiceProfileId): Promise<Buffer> {
  const key = `${profileId}:${text}`;
  const cached = audioCache.get(key);
  if (cached) {
    // Refresh insertion order for simple LRU behavior
    audioCache.delete(key);
    audioCache.set(key, cached);
    return cached;
  }

  const inflight = inflightRequests.get(key);
  if (inflight) {
    return inflight;
  }

  const profile = VOICE_STUDIO_PROFILES[profileId];
  const task = (async () => {
    const interaction = await audioAi.interactions.create({
      model: TTS_MODEL,
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style: profile.style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'ru-RU',
            voice: profile.voice,
          },
        ],
      },
      store: false,
    });

    const base64Audio = interaction.output_audio?.data;
    if (!base64Audio) {
      throw new Error('Сервис озвучки вернул пустой аудиоответ.');
    }

    const wavBuffer = Buffer.from(base64Audio, 'base64');
    setCachedAudio(key, wavBuffer);
    return wavBuffer;
  })();

  inflightRequests.set(key, task);
  try {
    return await task;
  } finally {
    inflightRequests.delete(key);
  }
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.post('/api/tts', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Сервис озвучки не настроен: отсутствует GEMINI_API_KEY в Settings > Secrets.',
      });
      return;
    }

    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const rawProfile = typeof req.body?.profile === 'string' ? req.body.profile.trim() : 'announcer';

    if (!rawText) {
      res.status(400).json({ error: 'Пустой текст для озвучки.' });
      return;
    }
    if (rawText.length > MAX_TEXT_LENGTH) {
      res.status(400).json({ error: `Текст слишком длинный (максимум ${MAX_TEXT_LENGTH} символов).` });
      return;
    }
    if (!VALID_PROFILES.has(rawProfile)) {
      res.status(400).json({ error: 'Неизвестный голосовой профиль.' });
      return;
    }

    const profileId = rawProfile as VoiceProfileId;
    try {
      const wavBuffer = await synthesizeSpeech(rawText, profileId);
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.setHeader('Content-Length', String(wavBuffer.length));
      res.status(200).send(wavBuffer);
    } catch (err) {
      const status = getErrorStatus(err);
      const message = getErrorMessage(err);
      console.error(`[TTS] Error (${status}) for profile=${profileId}:`, message);
      res.status(status).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
