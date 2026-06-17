import crypto from "node:crypto";

export type KidSession = {
  familyId: string;
  kidId: string;
  kidName: string;
  exp: number;
};

const cookieName = "homecrew_kid";

function secret() {
  return process.env.KID_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "dev-secret";
}

export function getKidCookieName() {
  return cookieName;
}

export function signKidSession(session: KidSession) {
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyKidSession(value?: string): KidSession | null {
  if (!value) return null;
  const [payload, sig] = value.split(".");
  if (!payload || !sig) return null;

  const expected = crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;

  const session = JSON.parse(Buffer.from(payload, "base64url").toString()) as KidSession;
  if (session.exp < Date.now()) return null;
  return session;
}
