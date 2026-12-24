import { google } from "googleapis";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import { decryptJson, encryptJson } from "../lib/crypto";
export async function sendDigestEmail(userId: string, subject: string, htmlBody: string): Promise<boolean> {
  if (!env.GOOGLE_OAUTH_CLIENT_ID || !env.GOOGLE_OAUTH_CLIENT_SECRET) return false;
  const tokenRow = await prisma.oAuthToken.findUnique({ where: { userId_provider: { userId, provider: "gmail" } } });
  if (!tokenRow) return false;
  const refreshToken = decryptJson<string>(tokenRow.encryptedRefreshToken);
  if (!refreshToken) return false;
  const oauth2 = new google.auth.OAuth2(env.GOOGLE_OAUTH_CLIENT_ID, env.GOOGLE_OAUTH_CLIENT_SECRET, env.GOOGLE_OAUTH_REDIRECT_URI);
  oauth2.setCredentials({ access_token: decryptJson<string>(tokenRow.encryptedAccessToken) || undefined, refresh_token: refreshToken });
  oauth2.on("tokens", async (t) => { if (t.access_token) await prisma.oAuthToken.update({ where: { id: tokenRow.id }, data: { encryptedAccessToken: encryptJson(t.access_token), expiresAt: new Date(t.expiry_date || Date.now() + 3600000) } }); });
  const raw = Buffer.from([`To: ${tokenRow.emailAddress}`, `Subject: ${subject}`, "MIME-Version: 1.0", "Content-Type: text/html; charset=utf-8", "", htmlBody].join("\r\n")).toString("base64url");
  await google.gmail({ version: "v1", auth: oauth2 }).users.messages.send({ userId: "me", requestBody: { raw } });
  return true;
}
