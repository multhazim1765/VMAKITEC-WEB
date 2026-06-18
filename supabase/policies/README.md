# RLS Policy Summary

The canonical policies live in `supabase/migrations/202606180001_initial_schema.sql`.

- Public users cannot directly insert, read, update, or delete `contacts`.
- Public users cannot directly insert or read `analytics`.
- Edge Functions use the Supabase service role after server-side validation.
- Authenticated users can access admin data only when their JWT email exists in `public.admins`.
- `rate_limits` is private and only used by Edge Functions.

This avoids exposing business inquiry data through the public anon key.
