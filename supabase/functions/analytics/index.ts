import { handleOptions, jsonResponse } from "../_shared/cors.ts";
import {
  assertRateLimit,
  detectBrowser,
  detectDevice,
  getIp,
  normalizeText,
  sha256,
  supabaseAdmin,
} from "../_shared/security.ts";

const allowedEvents = new Set([
  "page_view",
  "service_click",
  "whatsapp_click",
  "contact_submit",
]);

Deno.serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const payload = await req.json();
    const eventType = normalizeText(payload.event_type, 80);
    const page = normalizeText(payload.page, 500) || "/";
    const userAgent = req.headers.get("user-agent") ?? "";
    const ip = getIp(req);

    if (!allowedEvents.has(eventType)) {
      return jsonResponse({ error: "Invalid event type" }, 400);
    }

    await assertRateLimit({
      bucket: "analytics",
      key: ip,
      max: Number(Deno.env.get("ANALYTICS_RATE_LIMIT_MAX") ?? 120),
      windowSeconds: Number(Deno.env.get("ANALYTICS_RATE_LIMIT_WINDOW_SECONDS") ?? 3600),
    });

    const { error } = await supabaseAdmin.from("analytics").insert({
      event_type: eventType,
      page,
      device: normalizeText(payload.device, 80) || detectDevice(userAgent),
      browser: normalizeText(payload.browser, 120) || detectBrowser(userAgent),
      ip_hash: await sha256(ip),
      metadata: typeof payload.metadata === "object" && payload.metadata !== null ? payload.metadata : {},
    });

    if (error) throw error;

    return jsonResponse({ ok: true });
  } catch (error) {
    console.error(error);
    if (error instanceof Error && error.message === "Rate limit exceeded") {
      return jsonResponse({ error: "Too many requests" }, 429);
    }
    return jsonResponse({ error: "Unable to track analytics" }, 500);
  }
});
