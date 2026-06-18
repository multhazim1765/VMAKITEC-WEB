import { handleOptions, jsonResponse } from "../_shared/cors.ts";
import {
  assertRateLimit,
  detectBrowser,
  detectDevice,
  getIp,
  isValidEmail,
  normalizeText,
  sha256,
  supabaseAdmin,
} from "../_shared/security.ts";

type ContactPayload = {
  name?: string;
  company?: string;
  email?: string;
  message?: string;
  selected_architecture?: string;
  automation_depth?: number | string;
  page?: string;
  website?: string;
};

async function sendEmail(to: string, subject: string, html: string) {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("FROM_EMAIL") ?? "VMAKITEC <noreply@example.com>";

  if (!apiKey) {
    console.warn("RESEND_API_KEY is not configured; skipping email delivery.");
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to,
      subject,
      html,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Email provider failed: ${response.status} ${body}`);
  }
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) =>
    ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    })[char] ?? char
  );
}

Deno.serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const payload = (await req.json()) as ContactPayload;

    if (payload.website) {
      return jsonResponse({ ok: true });
    }

    const ip = getIp(req);
    const userAgent = req.headers.get("user-agent") ?? "";
    const name = normalizeText(payload.name ?? payload.company, 120);
    const email = normalizeText(payload.email, 254).toLowerCase();
    const message = normalizeText(payload.message, 5000);
    const selectedArchitecture = normalizeText(payload.selected_architecture, 80) || null;
    const depth = Number(payload.automation_depth);
    const automationDepth = Number.isFinite(depth) ? Math.min(100, Math.max(10, Math.round(depth))) : null;
    const page = normalizeText(payload.page, 500) || "/";

    if (name.length < 2) {
      return jsonResponse({ error: "Please enter a valid name." }, 400);
    }
    if (!isValidEmail(email)) {
      return jsonResponse({ error: "Please enter a valid email address." }, 400);
    }
    if (message.length < 10) {
      return jsonResponse({ error: "Please enter a message with at least 10 characters." }, 400);
    }

    await assertRateLimit({
      bucket: "contact",
      key: `${ip}:${email}`,
      max: Number(Deno.env.get("CONTACT_RATE_LIMIT_MAX") ?? 5),
      windowSeconds: Number(Deno.env.get("CONTACT_RATE_LIMIT_WINDOW_SECONDS") ?? 3600),
    });

    const ipHash = await sha256(ip);
    const { data: contact, error: insertError } = await supabaseAdmin
      .from("contacts")
      .insert({
        name,
        email,
        message,
        source_page: page,
        selected_architecture: selectedArchitecture,
        automation_depth: automationDepth,
        user_agent: userAgent.slice(0, 1000),
        ip_hash: ipHash,
      })
      .select("id, created_at")
      .single();

    if (insertError) {
      throw insertError;
    }

    await supabaseAdmin.from("analytics").insert({
      event_type: "contact_submit",
      page,
      device: detectDevice(userAgent),
      browser: detectBrowser(userAgent),
      ip_hash: ipHash,
      metadata: {
        contact_id: contact.id,
        selected_architecture: selectedArchitecture,
        automation_depth: automationDepth,
      },
    });

    const adminEmail = Deno.env.get("ADMIN_NOTIFICATION_EMAIL") ?? "vmakitec@gmail.com";
    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeMessage = escapeHtml(message);
    const safeArchitecture = escapeHtml(selectedArchitecture ?? "Not selected");
    const safeDepth = escapeHtml(String(automationDepth ?? "Not selected"));

    const adminHtml = `
      <h2>New Website Inquiry</h2>
      <p><strong>Name:</strong> ${safeName}</p>
      <p><strong>Email:</strong> ${safeEmail}</p>
      <p><strong>Message:</strong></p>
      <p>${safeMessage}</p>
      <p><strong>Architecture:</strong> ${safeArchitecture}</p>
      <p><strong>Automation Depth:</strong> ${safeDepth}</p>
      <p><strong>Submitted:</strong> ${contact.created_at}</p>
    `;
    const customerHtml = `
      <h2>Thanks for contacting VMAKITEC</h2>
      <p>Hello ${safeName},</p>
      <p>We received your project inquiry and will contact you soon.</p>
      <p>For faster discussion, WhatsApp us at +91 9600244885.</p>
      <p>VMAKITEC<br>We Make IT Easy</p>
    `;

    await Promise.all([
      sendEmail(adminEmail, "New Website Inquiry", adminHtml),
      sendEmail(email, "We received your VMAKITEC inquiry", customerHtml),
    ]);

    return jsonResponse({
      ok: true,
      contact_id: contact.id,
      message: "Thanks. Your inquiry was submitted successfully.",
    });
  } catch (error) {
    console.error(error);
    if (error instanceof Error && error.message === "Rate limit exceeded") {
      return jsonResponse({ error: "Too many requests. Please try again later." }, 429);
    }
    return jsonResponse({ error: "Unable to submit inquiry right now." }, 500);
  }
});
