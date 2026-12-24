import { z } from "zod";
import dotenv from "dotenv";
dotenv.config();

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  ENCRYPTION_KEY_HEX: z.string().length(64),
  GEMINI_API_KEY: z.string().optional(),
  FIREBASE_PROJECT_ID: z.string().optional(),
  FIREBASE_CLIENT_EMAIL: z.string().optional(),
  FIREBASE_PRIVATE_KEY: z.string().optional(),
  DEV_BYPASS_AUTH_TOKEN: z.string().optional(),
  APP_OWNER_PASSWORD: z.string().optional(),
  SEED_USER_EMAIL: z.string().optional(),
  SEED_USER_AUTH_UID: z.string().optional(),
  GOOGLE_OAUTH_CLIENT_ID: z.string().optional(),
  GOOGLE_OAUTH_CLIENT_SECRET: z.string().optional(),
  GOOGLE_OAUTH_REDIRECT_URI: z.string().optional(),
  CRON_SECRET: z.string().min(16),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  STORAGE_DIR: z.string().default("./storage"),
  GITHUB_DISPATCH_TOKEN: z.string().optional(),
  GITHUB_REPO: z.string().optional(),
});
export const env = EnvSchema.parse(process.env);
