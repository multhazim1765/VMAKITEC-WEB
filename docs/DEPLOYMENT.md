# VMAKITEC Production Setup

## 1. Supabase Project

Create a Supabase project and copy:

- Project URL
- Anon key
- Service role key

Keep the service role key server-only. Never place it in HTML, JavaScript, GitHub, or Vercel public environment variables.

## 2. Database

Apply the migration:

```bash
supabase db push
```

The migration creates:

- `contacts`
- `analytics`
- `admins`
- `rate_limits`
- RLS policies
- admin helper function
- indexes and constraints

## 3. Admin User

In Supabase Dashboard:

1. Go to Authentication > Users.
2. Create a user for `vmakitec@gmail.com`.
3. Run `supabase/seed.sql`, or insert:

```sql
insert into public.admins (email, role)
values ('vmakitec@gmail.com', 'super_admin')
on conflict (email) do update set role = excluded.role;
```

Only authenticated users whose email exists in `admins` can access contacts and analytics.

## 4. Email Provider

This scaffold uses Resend from Supabase Edge Functions.

1. Verify your sending domain in Resend.
2. Create a Resend API key.
3. Set `FROM_EMAIL` to a verified sender, for example `VMAKITEC <noreply@vmakitec.com>`.

## 5. Edge Function Secrets

```bash
supabase secrets set SUPABASE_URL="https://bophryfbdijzxfpprwjt.supabase.co"
supabase secrets set SUPABASE_ANON_KEY="sb_publishable_lqERd2iqVs0ZTqb-6t2P_w_bRlR5awQ"
supabase secrets set SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
supabase secrets set RESEND_API_KEY="re_your_key"
supabase secrets set ADMIN_NOTIFICATION_EMAIL="vmakitec@gmail.com"
supabase secrets set FROM_EMAIL="VMAKITEC <noreply@your-domain.com>"
```

Optional:

```bash
supabase secrets set CONTACT_RATE_LIMIT_MAX="5"
supabase secrets set CONTACT_RATE_LIMIT_WINDOW_SECONDS="3600"
supabase secrets set ANALYTICS_RATE_LIMIT_MAX="120"
supabase secrets set ANALYTICS_RATE_LIMIT_WINDOW_SECONDS="3600"
```

## 6. Deploy Edge Functions

```bash
supabase functions deploy send-contact-email
supabase functions deploy analytics
supabase functions deploy admin
```

## 7. Frontend Configuration

Update `index.html` and `admin.html`:

```js
window.VMAKITEC_CONFIG = {
  SUPABASE_URL: "https://bophryfbdijzxfpprwjt.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_lqERd2iqVs0ZTqb-6t2P_w_bRlR5awQ"
};
```

The public anon key is safe in the browser because RLS blocks direct table access. Public writes go through validated Edge Functions.

## 8. Vercel

Deploy this folder to Vercel as a static site.

Set the same public values in your build process if you later move to a bundler/framework:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`

Routes:

- `/` website
- `/admin` admin dashboard

## 9. Production Security Checklist

- Enable email confirmation for admin users.
- Use a strong password for the admin account.
- Keep the service role key only in Supabase Edge Function secrets.
- Verify email sender domain before launch.
- Keep RLS enabled on all business tables.
- Review analytics retention requirements before collecting additional personal data.
- Add a privacy policy if you expand tracking beyond operational analytics.

## 10. Future Modules

The schema is ready to expand with:

- `clients`
- `projects`
- `tickets`
- `invoices`
- `employees`
- `client_memberships`
- `project_events`

Keep the same model: public actions through Edge Functions, private data protected by RLS, and role checks through membership tables.
