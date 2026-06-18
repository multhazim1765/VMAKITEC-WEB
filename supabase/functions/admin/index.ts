import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { handleOptions, jsonResponse } from "../_shared/cors.ts";
import { normalizeText, supabaseAdmin } from "../_shared/security.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";

async function requireAdmin(req: Request) {
  const authorization = req.headers.get("authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token) return null;

  const authClient = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false },
    global: { headers: { Authorization: authorization } },
  });

  const { data: userData, error: userError } = await authClient.auth.getUser(token);
  if (userError || !userData.user?.email) return null;

  const { data: admin, error } = await supabaseAdmin
    .from("admins")
    .select("email, role")
    .eq("email", userData.user.email.toLowerCase())
    .eq("role", "super_admin")
    .maybeSingle();

  if (error || !admin) return null;
  return userData.user;
}

Deno.serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;

  try {
    const user = await requireAdmin(req);
    if (!user) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const url = new URL(req.url);
    const resource = url.searchParams.get("resource") ?? "contacts";

    if (req.method === "GET" && resource === "contacts") {
      const search = normalizeText(url.searchParams.get("search"), 120).replace(/[,%()]/g, " ");
      const status = normalizeText(url.searchParams.get("status"), 40);
      const limit = Math.min(Number(url.searchParams.get("limit") ?? 50), 100);
      const offset = Number(url.searchParams.get("offset") ?? 0);

      let query = supabaseAdmin
        .from("contacts")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (status) {
        query = query.eq("status", status);
      }
      if (search) {
        query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%,message.ilike.%${search}%`);
      }

      const { data, error, count } = await query;
      if (error) throw error;
      return jsonResponse({ ok: true, data, count });
    }

    if (req.method === "GET" && resource === "analytics") {
      const limit = Math.min(Number(url.searchParams.get("limit") ?? 100), 500);
      const { data, error } = await supabaseAdmin
        .from("analytics")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return jsonResponse({ ok: true, data });
    }

    if (req.method === "PATCH" && resource === "contacts") {
      const payload = await req.json();
      const id = normalizeText(payload.id, 80);
      const status = normalizeText(payload.status, 40);
      if (!id || !["pending", "contacted", "completed"].includes(status)) {
        return jsonResponse({ error: "Invalid contact update" }, 400);
      }

      const { data, error } = await supabaseAdmin
        .from("contacts")
        .update({ status })
        .eq("id", id)
        .select("*")
        .single();
      if (error) throw error;
      return jsonResponse({ ok: true, data });
    }

    if (req.method === "DELETE" && resource === "contacts") {
      const id = normalizeText(url.searchParams.get("id"), 80);
      if (!id) return jsonResponse({ error: "Missing contact id" }, 400);

      const { error } = await supabaseAdmin.from("contacts").delete().eq("id", id);
      if (error) throw error;
      return jsonResponse({ ok: true });
    }

    if (req.method === "GET" && resource === "pop_messages") {
      const { data, error } = await supabaseAdmin
        .from("pop_messages")
        .select("*")
        .order("display_order", { ascending: true });
      if (error) throw error;
      return jsonResponse({ ok: true, data });
    }

    if (req.method === "POST" && resource === "pop_messages") {
      const payload = await req.json();
      const title = normalizeText(payload.title, 200);
      const contentType = normalizeText(payload.content_type, 40);
      const textContent = payload.text_content ? normalizeText(payload.text_content, 2000) : null;
      const images = Array.isArray(payload.images) ? payload.images : [];

      if (!title || !["text", "image", "carousel"].includes(contentType)) {
        return jsonResponse({ error: "Invalid pop message" }, 400);
      }

      const { data, error } = await supabaseAdmin
        .from("pop_messages")
        .insert({
          title,
          content_type: contentType,
          text_content: textContent,
          images,
          is_active: payload.is_active !== false,
          display_order: payload.display_order || 0,
        })
        .select("*")
        .single();
      if (error) throw error;
      return jsonResponse({ ok: true, data });
    }

    if (req.method === "PATCH" && resource === "pop_messages") {
      const payload = await req.json();
      const id = normalizeText(payload.id, 80);
      if (!id) return jsonResponse({ error: "Missing pop message id" }, 400);

      const updates: any = {};
      if (payload.title) updates.title = normalizeText(payload.title, 200);
      if (payload.content_type) updates.content_type = normalizeText(payload.content_type, 40);
      if (payload.text_content !== undefined) updates.text_content = payload.text_content ? normalizeText(payload.text_content, 2000) : null;
      if (Array.isArray(payload.images)) updates.images = payload.images;
      if (payload.is_active !== undefined) updates.is_active = Boolean(payload.is_active);
      if (payload.display_order !== undefined) updates.display_order = Number(payload.display_order);

      const { data, error } = await supabaseAdmin
        .from("pop_messages")
        .update(updates)
        .eq("id", id)
        .select("*")
        .single();
      if (error) throw error;
      return jsonResponse({ ok: true, data });
    }

    if (req.method === "DELETE" && resource === "pop_messages") {
      const id = normalizeText(url.searchParams.get("id"), 80);
      if (!id) return jsonResponse({ error: "Missing pop message id" }, 400);

      const { error } = await supabaseAdmin.from("pop_messages").delete().eq("id", id);
      if (error) throw error;
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: "Not found" }, 404);
  } catch (error) {
    console.error(error);
    return jsonResponse({ error: "Admin request failed" }, 500);
  }
});
