import { z } from "zod";
import { createEnv } from "@t3-oss/env-nextjs";

export const env = createEnv({
  server: {
    DATABASE_URL: z.string().min(1).default("file:./data/arcmono.db"),
    AUDIO_STORAGE_DIR: z.string().min(1).default("./data/audio"),
    MONO_V1_API_URL: z.string().url().default("http://127.0.0.1:8001"),
    APP_URL: z.string().url().default("https://mono.arcnek.com"),
  },
  experimental__runtimeEnv: {},
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
});
