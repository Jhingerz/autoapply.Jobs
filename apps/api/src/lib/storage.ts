import fs from "fs/promises";
import path from "path";
import { env } from "../config/env";
export async function saveFile(key: string, buffer: Buffer, _mime: string): Promise<string> {
  const target = path.resolve(env.STORAGE_DIR, key);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, buffer);
  return key;
}
