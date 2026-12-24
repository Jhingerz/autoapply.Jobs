import crypto from "crypto";
import { env } from "../config/env";
const KEY = Buffer.from(env.ENCRYPTION_KEY_HEX, "hex");

export function encryptJson(data: unknown): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", KEY, iv);
  const encrypted = Buffer.concat([cipher.update(Buffer.from(JSON.stringify(data), "utf8")), cipher.final()]);
  return JSON.stringify({ v: 1, iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), ct: encrypted.toString("base64") });
}

export function decryptJson<T>(payload: string | null | undefined): T | null {
  if (!payload) return null;
  const p = JSON.parse(payload);
  const decipher = crypto.createDecipheriv("aes-256-gcm", KEY, Buffer.from(p.iv, "base64"));
  decipher.setAuthTag(Buffer.from(p.tag, "base64"));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(p.ct, "base64")), decipher.final()]).toString("utf8")) as T;
}

export function sha256(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}
