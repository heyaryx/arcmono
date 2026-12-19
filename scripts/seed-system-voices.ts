import "dotenv/config";

import fs from "node:fs/promises";
import fsSync from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

import { PrismaClient } from "../src/generated/prisma/client";

const SYSTEM_VOICES_DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "system-voices",
);

const DATABASE_URL = process.env["DATABASE_URL"] ?? "file:./data/arcmono.db";
const AUDIO_STORAGE_DIR = path.resolve(
  process.cwd(),
  process.env["AUDIO_STORAGE_DIR"] ?? "./data/audio",
);

const GRADIENT_PALETTE = [
  "linear-gradient(45deg, #8b5cf6, #ec4899, #ffffff, #3b82f6)",
  "linear-gradient(45deg, #3b82f6, #10b981, #ffffff, #f59e0b)",
  "linear-gradient(45deg, #ec4899, #f97316, #ffffff, #8b5cf6)",
  "linear-gradient(45deg, #10b981, #3b82f6, #ffffff, #f43f5e)",
  "linear-gradient(45deg, #f43f5e, #f59e0b, #ffffff, #10b981)",
];

function resolveSqliteUrl(rawUrl: string): string {
  const filePath = rawUrl.startsWith("file:") ? rawUrl.slice(5) : rawUrl;
  const absolutePath = path.isAbsolute(filePath)
    ? filePath
    : path.resolve(process.cwd(), filePath);

  fsSync.mkdirSync(path.dirname(absolutePath), { recursive: true });
  return `file:${absolutePath}`;
}

const adapter = new PrismaBetterSqlite3({
  url: resolveSqliteUrl(DATABASE_URL),
});
const prisma = new PrismaClient({ adapter });

const systemVoices = [
  {
    name: "Kael",
    sourceFile: "Aaron.wav",
    description: "Calm and reflective, ideal for audiobooks",
    category: "AUDIOBOOK",
    language: "en-US",
    refText: "Just as surfers wait for the perfect wave, we must be patient as we learn new things.",
  },
  {
    name: "Lyra",
    sourceFile: "Abigail.wav",
    description: "Warm, natural British conversational tone",
    category: "CONVERSATIONAL",
    language: "en-GB",
    refText: "Hello, my name is Jess. I love people and good conversations. What do you feel like talking about today?",
  },
  {
    name: "Nadia",
    sourceFile: "Anaya.wav",
    description: "Clear and polite, suited for assistants",
    category: "CUSTOMER_SERVICE",
    language: "en-IN",
    refText: "Hello sir, I'm Savi from ATX Health Insurance. How can I support you with your health coverage today?",
  },
  {
    name: "Soren",
    sourceFile: "Andy.wav",
    description: "Balanced and versatile all-purpose narrator",
    category: "GENERAL",
    language: "en-US",
    refText: "Dreams are made stronger when forged in the fire of honor. Imagination is the wind under the wings of growth. Literature paints vibrant worlds of imagination.",
  },
  {
    name: "Rowan",
    sourceFile: "Archer.wav",
    description: "Laid-back storytelling pace with depth",
    category: "NARRATIVE",
    language: "en-US",
    refText: "The best journeys answer questions you didn't even know to ask. Every journey starts with a single pedal stroke.",
  },
  {
    name: "Caleb",
    sourceFile: "Brian.wav",
    description: "Professional and steady support delivery",
    category: "CUSTOMER_SERVICE",
    language: "en-US",
    refText: "Hi there, you've reached Acme Corp. How may I help you? Sure, your confirmation code is AZ5375Y.",
  },
  {
    name: "Freya",
    sourceFile: "Chloe.wav",
    description: "Bright and upbeat with crisp articulation",
    category: "CORPORATE",
    language: "en-AU",
    refText: "Hey there, Kayleigh here, your go-to for all things sales and Friday night work drinks, bringing a smile and some serious results.",
  },
  {
    name: "Jude",
    sourceFile: "Dylan.wav",
    description: "Intimate, relaxed late-night voice",
    category: "GENERAL",
    language: "en-US",
    refText: "Life's messy, weird, and pretty amazing. Let's talk about it. No filters, just real words and real moments.",
  },
  {
    name: "Milo",
    sourceFile: "Emmanuel.wav",
    description: "Expressive and playful character voice",
    category: "CHARACTERS",
    language: "en-US",
    refText: "My bunny's name is Oscar. He is white and fluffy. I love to cuddle him and play games with him in the yard.",
  },
  {
    name: "Julian",
    sourceFile: "Ethan.wav",
    description: "Polished studio-grade voiceover delivery",
    category: "VOICEOVER",
    language: "en-US",
    refText: "Let me bring your script to life with clarity, warmth, and just the right touch of enthusiasm.",
  },
  {
    name: "Clara",
    sourceFile: "Evelyn.wav",
    description: "Heartfelt and approachable conversational tone",
    category: "CONVERSATIONAL",
    language: "en-US",
    refText: "Hey y'all, wanna know a secret? You are awesome. Don't let no one tell you different. I love you like a cricket loves chirping.",
  },
  {
    name: "Orion",
    sourceFile: "Gavin.wav",
    description: "Soothing and grounded for guided sessions",
    category: "MEDITATION",
    language: "en-US",
    refText: "The right voice doesn't compete for attention. It earns it, with tone, timing, and a sense of something more.",
  },
  {
    name: "Atlas",
    sourceFile: "Gordon.wav",
    description: "Confident and uplifting motivational voice",
    category: "MOTIVATIONAL",
    language: "en-US",
    refText: "Even the smallest steps create ripples of happiness. Keep moving forward and let your light shine.",
  },
  {
    name: "Dante",
    sourceFile: "Ivan.wav",
    description: "Deep, cinematic dramatic presence",
    category: "CHARACTERS",
    language: "ru-RU",
    refText: "Морщины должны просто показывать, где была улыбка.",
  },
  {
    name: "Elena",
    sourceFile: "Laura.wav",
    description: "Authentic and warm everyday narrator",
    category: "CONVERSATIONAL",
    language: "en-US",
    refText: "My name is Kerrigan, and I have an American-Scottish voice from the Midwest. My voice is authentic, warm, conversational, and Native English.",
  },
  {
    name: "Nora",
    sourceFile: "Lucy.wav",
    description: "Composed and direct executive tone",
    category: "CUSTOMER_SERVICE",
    language: "en-US",
    refText: "Got it. Thank you for sharing that. So to give you more info about lower monthly payment options, could you tell me how much you owe on all",
  },
  {
    name: "Zara",
    sourceFile: "Madison.wav",
    description: "Energetic and conversational podcast host",
    category: "PODCAST",
    language: "en-US",
    refText: "Anyways, hi guys. Welcome back to Extra Dirty. This week's episode is going to be part two. We're going to be talking about how much we love Graydon, my warped",
  },
  {
    name: "Aria",
    sourceFile: "Marisol.wav",
    description: "Crisp, persuasive commercial delivery",
    category: "ADVERTISING",
    language: "en-US",
    refText: "We know how easy it is to stay stuck in survival mode. That's why we show you how to use AI as a creative co-pilot.",
  },
  {
    name: "Maya",
    sourceFile: "Meera.wav",
    description: "Friendly and clear helpful assistant",
    category: "CUSTOMER_SERVICE",
    language: "en-IN",
    refText: "Thank you for using Eleven Labs. I am Annika, your new customer service agent. Happy to help you.",
  },
  {
    name: "Arthur",
    sourceFile: "Walter.wav",
    description: "Textured, wise elder storyteller",
    category: "NARRATIVE",
    language: "en-US",
    refText: "Let me tell you what my grandpa told me when I was just six years old. Son, always speak",
  },
];

async function saveSystemVoiceAudio(key: string, buffer: Buffer) {
  const fullPath = path.join(AUDIO_STORAGE_DIR, key);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);
}

async function main() {
  console.log(`Seeding ${systemVoices.length} Arcmono voices with transcripts...`);

  await prisma.voice.deleteMany({ where: { variant: "SYSTEM" } });

  for (let i = 0; i < systemVoices.length; i++) {
    const meta = systemVoices[i]!;
    const gradientColors = GRADIENT_PALETTE[i % GRADIENT_PALETTE.length]!;
    const buffer = Buffer.from(
      await fs.readFile(path.join(SYSTEM_VOICES_DIR, meta.sourceFile)),
    );

    const voice = await prisma.voice.create({
      data: {
        name: meta.name,
        variant: "SYSTEM",
        description: meta.description,
        category: meta.category,
        language: meta.language,
        refText: meta.refText,
        gradientColors,
      },
      select: { id: true },
    });

    const audioPath = `voices/system/${voice.id}.wav`;
    await saveSystemVoiceAudio(audioPath, buffer);
    await prisma.voice.update({
      where: { id: voice.id },
      data: { audioPath },
    });

    console.log(`- ${meta.name} (${meta.language})`);
  }

  console.log("Arcmono voice seed completed.");
}

main()
  .catch((error) => {
    console.error("Failed to seed system voices:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
