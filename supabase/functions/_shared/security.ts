import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

export const supabaseAdmin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: {
    persistSession: false,
  },
});

export function normalizeText(value: unknown, maxLength: number) {
  return String(value ?? "")
    .replace(/<[^>]*>?/gm, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(email);
}

export function getIp(req: Request) {
  return (
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

export async function sha256(input: string) {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function assertRateLimit(params: {
  bucket: string;
  key: string;
  max: number;
  windowSeconds: number;
}) {
  const now = new Date();
  const windowStart = new Date(
    Math.floor(now.getTime() / (params.windowSeconds * 1000)) * params.windowSeconds * 1000,
  ).toISOString();
  const keyHash = await sha256(params.key);

  const { data: existing, error: readError } = await supabaseAdmin
    .from("rate_limits")
    .select("id, request_count")
    .eq("bucket", params.bucket)
    .eq("key_hash", keyHash)
    .eq("window_start", windowStart)
    .maybeSingle();

  if (readError) {
    throw readError;
  }

  if (!existing) {
    const { error } = await supabaseAdmin.from("rate_limits").insert({
      bucket: params.bucket,
      key_hash: keyHash,
      window_start: windowStart,
      request_count: 1,
    });
    if (error) throw error;
    return;
  }

  if (existing.request_count >= params.max) {
    const retryAfter = params.windowSeconds - Math.floor((now.getTime() % (params.windowSeconds * 1000)) / 1000);
    const error = new Error("Rate limit exceeded");
    error.name = String(retryAfter);
    throw error;
  }

  const { error } = await supabaseAdmin
    .from("rate_limits")
    .update({ request_count: existing.request_count + 1 })
    .eq("id", existing.id);

  if (error) throw error;
}

export function detectDevice(userAgent: string) {
  if (/tablet|ipad/i.test(userAgent)) return "tablet";
  if (/mobile|android|iphone|ipod/i.test(userAgent)) return "mobile";
  return "desktop";
}

export function detectBrowser(userAgent: string) {
  if (/edg/i.test(userAgent)) return "Edge";
  if (/chrome|crios/i.test(userAgent)) return "Chrome";
  if (/safari/i.test(userAgent) && !/chrome|crios/i.test(userAgent)) return "Safari";
  if (/firefox|fxios/i.test(userAgent)) return "Firefox";
  return "Unknown";
}
