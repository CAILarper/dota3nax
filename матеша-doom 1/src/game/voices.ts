import { HeroClassId, Team, VoiceSubtitle } from './types';
import { HERO_CLASSES } from './constants';

export type HeroVoiceEvent =
  | 'select'
  | 'start'
  | 'move'
  | 'attack'
  | 'ability'
  | 'ult'
  | 'kill'
  | 'death'
  | 'levelUp'
  | 'buy';

type VoiceProfileId = HeroClassId | 'announcer';

const VOICE_VOLUMES: Record<VoiceProfileId, number> = {
  paladin: 0.92,
  berserker: 0.96,
  assassin: 0.88,
  ranger: 0.9,
  mage: 0.9,
  warlock: 0.95,
  announcer: 1.0,
};

const HERO_LINES: Record<HeroClassId, Record<HeroVoiceEvent, string[]>> = {
  paladin: {
    select: ['Свет укажет путь к победе!', 'Мой щит защитит невинных.', 'Клянусь честью, Тьма падёт.'],
    start: ['За Свет! В атаку!', 'Пусть враги трепещут перед силой веры.'],
    move: ['Иду на помощь.', 'Свет ведёт меня.', 'Шаг за шагом к победе.', 'Вперёд, к славе!'],
    attack: ['Правосудие свершится!', 'Получай удар света!', 'Я не отступлю!', 'Защищу союзников!'],
    ability: ['Сила Света!', 'Да падёт благословение!'],
    ult: ['Гнев Небес!', 'Очищение пламенем Света!'],
    kill: ['Тьма рассеялась.', 'Покойся с миром, враг.', 'Правосудие восторжествовало!'],
    death: ['Свет… не погаснет…', 'Я вернусь… сильнее…'],
    levelUp: ['Моя вера крепнет!', 'Свет даёт мне новую силу!'],
    buy: ['Достойная реликвия.', 'Пригодится в бою за Свет.'],
  },
  berserker: {
    select: ['Кровь и сталь! Вот моя стихия!', 'Кто первый попадётся под топор?', 'Р-р-ра! Я готов крушить!'],
    start: ['Пора пролить первую кровь!', 'Ломать! Крушить! Побеждать!'],
    move: ['Скорее в драку!', 'Я чую страх врагов!', 'Топор жаждет боя!', 'Не стоим на месте!'],
    attack: ['Разорву на куски!', 'Лови удар!', 'На колени!', 'Крушу всё подряд!'],
    ability: ['Вихрь стали!', 'Ярость кипит в жилах!'],
    ult: ['Земля содрогнётся!', 'Кровавая жатва началась!'],
    kill: ['Слабак!', 'Ха! Следующий!', 'Размазал по камню!'],
    death: ['Угх… хороший был бой…', 'Я ещё… отомщу…'],
    levelUp: ['Я становлюсь чудовищем!', 'Больше ярости! Больше силы!'],
    buy: ['Острая штука!', 'Теперь врагам точно конец.'],
  },
  assassin: {
    select: ['Тень уже за твоей спиной.', 'Тишина — лучшее оружие.', 'Выбери цель. Я закончу быстро.'],
    start: ['Ночь на моей стороне.', 'Никто не успеет моргнуть.'],
    move: ['Тихо, как ветер.', 'Растворяюсь в тенях.', 'Путь открыт.', 'Без лишнего шума.'],
    attack: ['Прямо в сердце!', 'Клинок найдёт цель.', 'Слишком медленно.', 'Одного удара хватит.'],
    ability: ['Шаг сквозь тень.', 'Ты не убежишь.'],
    ult: ['Танец клинков!', 'Никто не выйдет живым!'],
    kill: ['Бесшумно и чисто.', 'Ты даже не понял, что случилось.', 'Контракт выполнен.'],
    death: ['Тень… предала меня…', 'В следующий раз… не заметишь…'],
    levelUp: ['Клинки стали острее.', 'Мастерство растёт.'],
    buy: ['Прекрасное лезвие.', 'С этим охота станет быстрее.'],
  },
  ranger: {
    select: ['Ни одна стрела не пролетит мимо.', 'Лес и ветер — мои союзники.', 'Я вижу каждую слабость врага.'],
    start: ['Натянуть тетиву! В путь!', 'Охота начинается.'],
    move: ['Быстрее ветра.', 'Слежу за горизонтом.', 'На позицию.', 'Тихой поступью.'],
    attack: ['В яблочко!', 'Держи стрелу!', 'Дистанция на моей стороне!', 'Не подпущу близко!'],
    ability: ['Град стрел!', 'Попал в капкан!'],
    ult: ['Шторм клинков и ветра!', 'Небо потемнеет от стрел!'],
    kill: ['Меткий выстрел.', 'Добыча взята.', 'Одной целью меньше.'],
    death: ['Не хватило… шага…', 'Ветер… утих…'],
    levelUp: ['Мой глаз ещё зорче!', 'Скорость и точность растут.'],
    buy: ['Отличное снаряжение.', 'Лук и сталь — идеальный союз.'],
  },
  mage: {
    select: ['Стихии повинуются моей воле.', 'Знание — абсолютная мощь.', 'Буря уже собирается.'],
    start: ['Пусть магия решит исход!', 'Чувствую дрожь эфира.'],
    move: ['Мысль быстрее шага.', 'Поток маны силён.', 'Меняю позицию.', 'Уравновешенный шаг.'],
    attack: ['Ощути холод магии!', 'Искру молнии тебе!', 'Жалкая защита.', 'Стихия карает!'],
    ability: ['Замри на месте!', 'Гром и молния!'],
    ult: ['Метеоритный дождь!', 'Сгинь в буре стихий!'],
    kill: ['Блестящий расчёт.', 'Магия безупречна.', 'Превзойдён разумом.'],
    death: ['Мана… истощилась…', 'Невозможная… ошибка…'],
    levelUp: ['Тайны открываются мне!', 'Поток энергии удвоен!'],
    buy: ['Какая тонкая работа.', 'Артефакт усилит заклинания.'],
  },
  warlock: {
    select: ['Души шепчут твоё имя.', 'Бездна ждёт своей дани.', 'Смерть — лишь начало службы.'],
    start: ['Тьма поглотит эти земли!', 'Призову огонь преисподней.'],
    move: ['Души ведут меня.', 'Скрип костей и пепел.', 'Тень тянется вперёд.', 'Ничто не уйдёт.'],
    attack: ['Отдай мне душу!', 'Почувствуй дыхание Бездны.', 'Твоя жизнь угасает.', 'Проклятие ложится!'],
    ability: ['Коса жнеца!', 'Покров тьмы со мной.'],
    ult: ['Огонь Бездны! Горите!', 'Врата преисподней открыты!'],
    kill: ['Ещё одна душа в коллекцию.', 'Смерть была милосердна.', 'Пепел к пеплу.'],
    death: ['Бездна… заберёт… и вернёт…', 'Не конец… лишь перерыв…'],
    levelUp: ['Мои проклятия глубже!', 'Бездна дарует мне силу!'],
    buy: ['Пропитан тёмной магией.', 'Прекрасный сосуд для душ.'],
  },
};

const MAX_CLIENT_CACHE = 80;

class VoiceEngine {
  private ctx: AudioContext | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private activeGain: GainNode | null = null;
  private bufferCache = new Map<string, AudioBuffer>();
  private rawCache = new Map<string, ArrayBuffer>();
  private inflight = new Map<string, Promise<ArrayBuffer | null>>();

  private muted = false;
  private isPlaying = false;
  private playbackSeq = 0;
  private subtitleSeq = 1;
  private lastSpokeAt = 0;
  private lastMoveAt = 0;
  private lastAttackAt = 0;
  private activeSubtitle: VoiceSubtitle | null = null;
  private lastError: string | null = null;

  public unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Ignore resume rejection if invoked without gesture
      });
    }
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (m) {
      this.stopCurrentAudio();
    }
  }

  public tick(dt: number) {
    if (this.activeSubtitle) {
      this.activeSubtitle.ttl -= dt;
      if (this.activeSubtitle.ttl <= 0) {
        this.activeSubtitle = null;
      }
    }
  }

  public getActiveSubtitle(): VoiceSubtitle | null {
    return this.activeSubtitle ? { ...this.activeSubtitle } : null;
  }

  public getLastError(): string | null {
    return this.lastError;
  }

  public clear() {
    this.activeSubtitle = null;
    this.playbackSeq++;
    this.stopCurrentAudio();
  }

  private stopCurrentAudio() {
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Already stopped
      }
      this.activeSource = null;
    }
    if (this.activeGain) {
      try {
        this.activeGain.disconnect();
      } catch {
        // Ignore
      }
      this.activeGain = null;
    }
    this.isPlaying = false;
  }

  private cacheRaw(key: string, data: ArrayBuffer) {
    if (this.rawCache.has(key)) {
      this.rawCache.delete(key);
    } else if (this.rawCache.size >= MAX_CLIENT_CACHE) {
      const oldest = this.rawCache.keys().next().value;
      if (oldest !== undefined) {
        this.rawCache.delete(oldest);
        this.bufferCache.delete(oldest);
      }
    }
    this.rawCache.set(key, data);
  }

  private async fetchAudioBytes(text: string, profile: VoiceProfileId): Promise<ArrayBuffer | null> {
    const key = `${profile}:${text}`;
    const cached = this.rawCache.get(key);
    if (cached) {
      this.rawCache.delete(key);
      this.rawCache.set(key, cached);
      return cached;
    }

    const pending = this.inflight.get(key);
    if (pending) return pending;

    const task = (async () => {
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, profile }),
        });
        if (!res.ok) {
          let errMsg = `Ошибка озвучки (${res.status})`;
          try {
            const payload = await res.json();
            if (typeof payload?.error === 'string' && payload.error) {
              errMsg = payload.error;
            }
          } catch {
            // Non-JSON error body
          }
          this.lastError = errMsg;
          console.error('[VoiceEngine] TTS request failed:', errMsg);
          return null;
        }
        this.lastError = null;
        const bytes = await res.arrayBuffer();
        if (bytes.byteLength === 0) {
          this.lastError = 'Сервис озвучки вернул пустой файл.';
          return null;
        }
        this.cacheRaw(key, bytes);
        return bytes;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Сетевая ошибка при запросе озвучки.';
        this.lastError = msg;
        console.error('[VoiceEngine] TTS fetch error:', msg);
        return null;
      }
    })();

    this.inflight.set(key, task);
    try {
      return await task;
    } finally {
      this.inflight.delete(key);
    }
  }

  private async decodeWav(key: string, raw: ArrayBuffer): Promise<AudioBuffer | null> {
    const cachedBuf = this.bufferCache.get(key);
    if (cachedBuf) return cachedBuf;

    this.unlock();
    if (!this.ctx) return null;

    try {
      // Pass a sliced copy because decodeAudioData detaches the input ArrayBuffer
      const decoded = await this.ctx.decodeAudioData(raw.slice(0));
      if (this.bufferCache.size >= MAX_CLIENT_CACHE) {
        const oldest = this.bufferCache.keys().next().value;
        if (oldest !== undefined) this.bufferCache.delete(oldest);
      }
      this.bufferCache.set(key, decoded);
      return decoded;
    } catch (err) {
      console.error('[VoiceEngine] Failed to decode WAV audio:', err);
      return null;
    }
  }

  private speakViaStudio(text: string, profile: VoiceProfileId, priority: boolean) {
    if (this.muted) return;
    const now = performance.now();
    if (!priority && (this.isPlaying || now - this.lastSpokeAt < 2200)) return;

    this.unlock();
    const mySeq = ++this.playbackSeq;
    if (priority) {
      this.stopCurrentAudio();
    }

    this.lastSpokeAt = now;
    const key = `${profile}:${text}`;

    void (async () => {
      const raw = await this.fetchAudioBytes(text, profile);
      if (!raw || this.muted || mySeq !== this.playbackSeq) return;

      const audioBuffer = await this.decodeWav(key, raw);
      if (!audioBuffer || !this.ctx || this.muted || mySeq !== this.playbackSeq) return;

      if (this.ctx.state === 'suspended') {
        try {
          await this.ctx.resume();
        } catch {
          return;
        }
      }
      if (this.muted || mySeq !== this.playbackSeq) return;

      this.stopCurrentAudio();

      const source = this.ctx.createBufferSource();
      source.buffer = audioBuffer;
      const gain = this.ctx.createGain();
      gain.gain.value = VOICE_VOLUMES[profile];

      source.connect(gain);
      gain.connect(this.ctx.destination);

      this.activeSource = source;
      this.activeGain = gain;
      this.isPlaying = true;

      // Sync subtitle lifetime to actual spoken audio length so it stays readable while speaking
      if (this.activeSubtitle && this.activeSubtitle.text === text) {
        this.activeSubtitle.ttl = Math.max(this.activeSubtitle.ttl, audioBuffer.duration + 0.55);
      }

      source.onended = () => {
        if (this.activeSource === source) {
          this.stopCurrentAudio();
        }
      };
      source.start(0);
    })();
  }

  public prefetchHeroStartLine(classId: HeroClassId): string {
    const pool = HERO_LINES[classId].start;
    const text = pool[Math.floor(Math.random() * pool.length)];
    void this.fetchAudioBytes(text, classId);
    return text;
  }

  public playHeroText(classId: HeroClassId, text: string, team: Team = 'radiant', priority = true) {
    this.activeSubtitle = {
      id: this.subtitleSeq++,
      speaker: HERO_CLASSES[classId].name,
      text,
      classId,
      team,
      isAnnouncer: false,
      ttl: 3.6,
    };
    this.speakViaStudio(text, classId, priority);
  }

  public playHeroLine(
    classId: HeroClassId,
    event: HeroVoiceEvent,
    team: Team = 'radiant',
    force = false,
  ) {
    const now = performance.now();
    // Smart throttling so clicking right-mouse doesn't spam TTS calls
    if (event === 'move') {
      if (now - this.lastMoveAt < 12000) return;
      this.lastMoveAt = now;
    } else if (event === 'attack') {
      if (now - this.lastAttackAt < 11000) return;
      this.lastAttackAt = now;
    } else if (!force && event === 'ability') {
      if (now - this.lastSpokeAt < 6000) return;
    }

    const pool = HERO_LINES[classId][event];
    if (!pool || pool.length === 0) return;
    const text = pool[Math.floor(Math.random() * pool.length)];
    const priority =
      event === 'select' || event === 'ult' || event === 'kill' || event === 'death' || event === 'start';

    this.activeSubtitle = {
      id: this.subtitleSeq++,
      speaker: HERO_CLASSES[classId].name,
      text,
      classId,
      team,
      isAnnouncer: false,
      ttl: event === 'move' || event === 'attack' ? 2.8 : 3.8,
    };

    this.speakViaStudio(text, classId, priority);
  }

  public playAnnouncer(text: string, team: Team | 'neutral' = 'neutral') {
    this.activeSubtitle = {
      id: this.subtitleSeq++,
      speaker: 'Диктор арены',
      text,
      team,
      isAnnouncer: true,
      ttl: 4.0,
    };
    this.speakViaStudio(text, 'announcer', true);
  }
}

export const voiceEngine = new VoiceEngine();
