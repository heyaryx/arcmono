import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

interface VoiceRecord {
  id: string;
  name: string;
  description: string | null;
  category: string;
  language: string;
  variant: "SYSTEM" | "CUSTOM";
  userId: string | null;
  audioPath: string;
  refText: string | null;
  gradientColors: string;
  createdAt: string;
}

interface AudioClipRecord {
  id: string;
  userId: string;
  title: string;
  text: string | null;
  voiceId: string;
  voiceName: string | null;
  service: string;
  audioPath: string | null;
  durationSec: number | null;
  createdAt: string;
}

interface StoreData {
  voices: VoiceRecord[];
  audioClips: AudioClipRecord[];
}

const SYSTEM_SEED_META: Array<{
  file: string;
  name: string;
  language: string;
  category: string;
  description: string;
  refText: string;
  gradientColors: string;
}> = [
  { file: "Aaron.wav", name: "Kael", language: "en-US", category: "NARRATION", description: "Warm, clear American male narrator ideal for audiobooks and explainers.", refText: "Just as surfers wait for the perfect wave, we must be patient as we learn new things.", gradientColors: "linear-gradient(45deg, #8b5cf6, #ec4899, #ffffff, #3b82f6)" },
  { file: "Abigail.wav", name: "Lyra", language: "en-US", category: "CONVERSATIONAL", description: "Friendly, natural American female voice for assistants and podcasts.", refText: "The crisp autumn air feels refreshing after the long hot summer.", gradientColors: "linear-gradient(45deg, #3b82f6, #10b981, #ffffff, #f59e0b)" },
  { file: "Anaya.wav", name: "Nadia", language: "ru-RU", category: "MULTILINGUAL", description: "Expressive Russian-accented voice for multilingual storytelling.", refText: "I'd love to visit Moscow one day, especially to see the Kremlin.", gradientColors: "linear-gradient(45deg, #ec4899, #f97316, #ffffff, #8b5cf6)" },
  { file: "Andy.wav", name: "Soren", language: "en-US", category: "CONVERSATIONAL", description: "Upbeat, approachable male voice great for product demos and dialogue.", refText: "The sound of rain hitting the window is one of the most calming things in the world.", gradientColors: "linear-gradient(45deg, #10b981, #3b82f6, #ffffff, #f43f5e)" },
  { file: "Archer.wav", name: "Rowan", language: "en-GB", category: "NARRATION", description: "Composed British male voice suited for documentaries and tutorials.", refText: "I've been meaning to visit Paris for years, but I still haven't made it.", gradientColors: "linear-gradient(45deg, #f43f5e, #f59e0b, #ffffff, #10b981)" },
  { file: "Brian.wav", name: "Caleb", language: "en-US", category: "NARRATION", description: "Deep, steady male voice built for news, intros, and narration.", refText: "I can't wait to explore Rome and see all the ancient history up close.", gradientColors: "linear-gradient(45deg, #8b5cf6, #ec4899, #ffffff, #3b82f6)" },
  { file: "Chloe.wav", name: "Freya", language: "en-US", category: "CONVERSATIONAL", description: "Bright, energetic female voice tailored for social clips and ads.", refText: "Why don't scientists trust atoms? Because they make up everything.", gradientColors: "linear-gradient(45deg, #3b82f6, #10b981, #ffffff, #f59e0b)" },
  { file: "Dylan.wav", name: "Jude", language: "en-US", category: "CONVERSATIONAL", description: "Relaxed conversational male voice for casual commentary.", refText: "A good book can make a quiet evening feel like an adventure.", gradientColors: "linear-gradient(45deg, #ec4899, #f97316, #ffffff, #8b5cf6)" },
  { file: "Emmanuel.wav", name: "Milo", language: "en-US", category: "EXPRESSIVE", description: "Rich, resonant male voice with warm dramatic range.", refText: "The way the light reflects off the water at sunset is mesmerizing.", gradientColors: "linear-gradient(45deg, #10b981, #3b82f6, #ffffff, #f43f5e)" },
  { file: "Ethan.wav", name: "Julian", language: "en-US", category: "PROFESSIONAL", description: "Crisp, articulate male voice for corporate training and briefs.", refText: "There is nothing better than waking up to a clear blue sky.", gradientColors: "linear-gradient(45deg, #f43f5e, #f59e0b, #ffffff, #10b981)" },
  { file: "Evelyn.wav", name: "Clara", language: "en-US", category: "PROFESSIONAL", description: "Polished female narrator ideal for courses and UI walkthroughs.", refText: "Nothing beats sitting around a crackling fire on a cold night.", gradientColors: "linear-gradient(45deg, #8b5cf6, #ec4899, #ffffff, #3b82f6)" },
  { file: "Gavin.wav", name: "Orion", language: "en-US", category: "EXPRESSIVE", description: "Dynamic male voice suited for characters and gaming.", refText: "Sometimes all you need is a fresh cup of coffee and a quiet morning.", gradientColors: "linear-gradient(45deg, #3b82f6, #10b981, #ffffff, #f59e0b)" },
  { file: "Gordon.wav", name: "Atlas", language: "en-GB", category: "PROFESSIONAL", description: "Authoritative British male voice for executive summaries.", refText: "Cooking at home is great, except for the mountains of dishes afterward.", gradientColors: "linear-gradient(45deg, #ec4899, #f97316, #ffffff, #8b5cf6)" },
  { file: "Ivan.wav", name: "Dante", language: "ru-RU", category: "MULTILINGUAL", description: "Low, measured Russian-accented voice for dramatic narration.", refText: "Moscow is on my bucket list, especially to see the Kremlin.", gradientColors: "linear-gradient(45deg, #10b981, #3b82f6, #ffffff, #f43f5e)" },
  { file: "Laura.wav", name: "Elena", language: "en-US", category: "CONVERSATIONAL", description: "Calm, reassuring female voice for wellness and customer support.", refText: "Spending time in nature always leaves me feeling refreshed.", gradientColors: "linear-gradient(45deg, #f43f5e, #f59e0b, #ffffff, #10b981)" },
  { file: "Lucy.wav", name: "Nora", language: "en-GB", category: "NARRATION", description: "Refined British female voice for documentary and editorial reads.", refText: "I'd love to see the northern lights in Iceland one day.", gradientColors: "linear-gradient(45deg, #8b5cf6, #ec4899, #ffffff, #3b82f6)" },
  { file: "Madison.wav", name: "Zara", language: "en-US", category: "EXPRESSIVE", description: "Lively young female voice for upbeat promos and reels.", refText: "Why did the tomato turn red? Because it saw the salad dressing.", gradientColors: "linear-gradient(45deg, #3b82f6, #10b981, #ffffff, #f59e0b)" },
  { file: "Marisol.wav", name: "Aria", language: "en-US", category: "CONVERSATIONAL", description: "Warm, melodic female voice with natural conversational pacing.", refText: "Watching a sunrise over the mountains is an unforgettable experience.", gradientColors: "linear-gradient(45deg, #ec4899, #f97316, #ffffff, #8b5cf6)" },
  { file: "Meera.wav", name: "Maya", language: "en-IN", category: "MULTILINGUAL", description: "Clear Indian-English female voice for global tutorials and apps.", refText: "What do you call a fish with no eyes? A fsh.", gradientColors: "linear-gradient(45deg, #10b981, #3b82f6, #ffffff, #f43f5e)" },
  { file: "Walter.wav", name: "Arthur", language: "en-US", category: "NARRATION", description: "Seasoned, authoritative male voice for documentary storytelling.", refText: "What did the grape say when it got stepped on? Nothing, it just let out a little wine.", gradientColors: "linear-gradient(45deg, #f43f5e, #f59e0b, #ffffff, #10b981)" },
];

function getStorePath(): string {
  const storageDir = path.resolve(
    process.cwd(),
    process.env.AUDIO_STORAGE_DIR ?? "./data/audio",
  );
  return path.join(path.dirname(storageDir), "arcmono-store.json");
}

function seedSystemVoicesIfNeeded(data: StoreData): StoreData {
  const hasSystem = data.voices.some((v) => v.variant === "SYSTEM");
  if (hasSystem) return data;

  const systemSrcDir = path.join(process.cwd(), "scripts", "system-voices");
  const audioDir = path.resolve(
    process.cwd(),
    process.env.AUDIO_STORAGE_DIR ?? "./data/audio",
  );
  const systemDestDir = path.join(audioDir, "voices", "system");
  fs.mkdirSync(systemDestDir, { recursive: true });

  const now = new Date().toISOString();
  for (const meta of SYSTEM_SEED_META) {
    const src = path.join(systemSrcDir, meta.file);
    if (!fs.existsSync(src)) continue;
    const id = `sys_${meta.name.toLowerCase()}`;
    const destName = `${id}.wav`;
    const dest = path.join(systemDestDir, destName);
    if (!fs.existsSync(dest)) {
      fs.copyFileSync(src, dest);
    }
    data.voices.push({
      id,
      name: meta.name,
      description: meta.description,
      category: meta.category,
      language: meta.language,
      variant: "SYSTEM",
      userId: null,
      audioPath: `voices/system/${destName}`,
      refText: meta.refText,
      gradientColors: meta.gradientColors,
      createdAt: now,
    });
  }
  return data;
}

function readStore(): StoreData {
  const storePath = getStorePath();
  fs.mkdirSync(path.dirname(storePath), { recursive: true });
  let data: StoreData = { voices: [], audioClips: [] };
  if (fs.existsSync(storePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(storePath, "utf8")) as StoreData;
      data = {
        voices: Array.isArray(parsed.voices) ? parsed.voices : [],
        audioClips: Array.isArray(parsed.audioClips) ? parsed.audioClips : [],
      };
    } catch {
      data = { voices: [], audioClips: [] };
    }
  }
  const beforeLen = data.voices.length;
  data = seedSystemVoicesIfNeeded(data);
  if (data.voices.length !== beforeLen || !fs.existsSync(storePath)) {
    writeStore(data);
  }
  return data;
}

function writeStore(data: StoreData) {
  const storePath = getStorePath();
  fs.mkdirSync(path.dirname(storePath), { recursive: true });
  fs.writeFileSync(storePath, JSON.stringify(data, null, 2), "utf8");
}

function hydrateDates<T extends { createdAt: string }>(
  row: T,
): Omit<T, "createdAt"> & { createdAt: Date } {
  return { ...row, createdAt: new Date(row.createdAt) };
}

export const jsonStoreClient = {
  voice: {
    async findMany(args?: {
      where?: {
        OR?: Array<{ variant?: string; userId?: string }>;
      };
    }) {
      const store = readStore();
      let list = store.voices;
      if (args?.where?.OR) {
        const ors = args.where.OR;
        list = list.filter((v) =>
          ors.some(
            (cond) =>
              (cond.variant === undefined || v.variant === cond.variant) &&
              (cond.userId === undefined || v.userId === cond.userId),
          ),
        );
      }
      list = [...list].sort((a, b) => {
        if (a.variant !== b.variant) return a.variant === "CUSTOM" ? 1 : -1;
        return a.name.localeCompare(b.name);
      });
      return list.map(hydrateDates);
    },
    async findUnique(args: { where: { id: string } }) {
      const store = readStore();
      const found = store.voices.find((v) => v.id === args.where.id);
      return found ? hydrateDates(found) : null;
    },
    async create(args: {
      data: {
        name: string;
        description?: string | null;
        category: string;
        language: string;
        variant: "SYSTEM" | "CUSTOM";
        userId?: string | null;
        audioPath: string;
        refText?: string | null;
        gradientColors: string;
      };
    }) {
      const store = readStore();
      const row: VoiceRecord = {
        id: `v_${crypto.randomBytes(8).toString("hex")}`,
        name: args.data.name,
        description: args.data.description ?? null,
        category: args.data.category,
        language: args.data.language,
        variant: args.data.variant,
        userId: args.data.userId ?? null,
        audioPath: args.data.audioPath,
        refText: args.data.refText ?? null,
        gradientColors: args.data.gradientColors,
        createdAt: new Date().toISOString(),
      };
      store.voices.push(row);
      writeStore(store);
      return hydrateDates(row);
    },
    async delete(args: { where: { id: string } }) {
      const store = readStore();
      const idx = store.voices.findIndex((v) => v.id === args.where.id);
      if (idx === -1) throw new Error("Voice not found");
      const [removed] = store.voices.splice(idx, 1);
      writeStore(store);
      return hydrateDates(removed!);
    },
  },
  audioClip: {
    async findMany(args?: {
      where?: {
        userId?: string;
        service?: string;
        audioPath?: { not: null };
      };
      take?: number;
    }) {
      const store = readStore();
      let list = store.audioClips;
      if (args?.where) {
        const w = args.where;
        list = list.filter((c) => {
          if (w.userId !== undefined && c.userId !== w.userId) return false;
          if (w.service !== undefined && c.service !== w.service) return false;
          if (w.audioPath?.not === null && c.audioPath === null) return false;
          return true;
        });
      }
      list = [...list].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
      if (args?.take) list = list.slice(0, args.take);
      return list.map(hydrateDates);
    },
    async findUnique(args: { where: { id: string } }) {
      const store = readStore();
      const found = store.audioClips.find((c) => c.id === args.where.id);
      return found ? hydrateDates(found) : null;
    },
    async create(args: {
      data: {
        userId: string;
        title: string;
        text?: string | null;
        voiceId: string;
        voiceName?: string | null;
        service: string;
        audioPath?: string | null;
        durationSec?: number | null;
      };
    }) {
      const store = readStore();
      const row: AudioClipRecord = {
        id: `c_${crypto.randomBytes(8).toString("hex")}`,
        userId: args.data.userId,
        title: args.data.title,
        text: args.data.text ?? null,
        voiceId: args.data.voiceId,
        voiceName: args.data.voiceName ?? null,
        service: args.data.service,
        audioPath: args.data.audioPath ?? null,
        durationSec: args.data.durationSec ?? null,
        createdAt: new Date().toISOString(),
      };
      store.audioClips.push(row);
      writeStore(store);
      return hydrateDates(row);
    },
    async delete(args: { where: { id: string } }) {
      const store = readStore();
      const idx = store.audioClips.findIndex((c) => c.id === args.where.id);
      if (idx === -1) throw new Error("Audio clip not found");
      const [removed] = store.audioClips.splice(idx, 1);
      writeStore(store);
      return hydrateDates(removed!);
    },
  },
};
