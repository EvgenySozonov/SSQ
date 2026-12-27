import { z } from 'zod';

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 chars'),
  APP_ORIGIN: z.string().default('http://localhost:3001'),
  SITE_KEY: z.string().default(''),
  TELEGRAM_BOT_TOKEN: z.string().default(''),
  TELEGRAM_CHAT_ID: z.string().default(''),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DOCS_ENABLED: z.enum(['true', 'false']).optional(),
});

export type Config = {
  port: number;
  databaseUrl: string;
  jwtSecret: string;
  appOrigin: string;
  siteKey: string;
  telegram: { botToken: string; chatId: string };
  isProduction: boolean;
  docsEnabled: boolean;
};

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid config: ${details}`);
  }
  const e = parsed.data;
  return {
    port: e.PORT,
    databaseUrl: e.DATABASE_URL,
    jwtSecret: e.JWT_SECRET,
    appOrigin: e.APP_ORIGIN,
    siteKey: e.SITE_KEY,
    telegram: { botToken: e.TELEGRAM_BOT_TOKEN, chatId: e.TELEGRAM_CHAT_ID },
    isProduction: e.NODE_ENV === 'production',
    docsEnabled: e.DOCS_ENABLED === undefined ? e.NODE_ENV !== 'production' : e.DOCS_ENABLED === 'true',
  };
}
