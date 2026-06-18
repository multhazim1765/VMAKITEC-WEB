# VMAKITEC Supabase Backend

Production-ready Supabase backend scaffold for the VMAKITEC website.

## Included

- PostgreSQL schema and RLS policies for `contacts`, `analytics`, and `admins`
- Supabase Edge Functions for contact email, analytics, and admin CRUD
- Static frontend integration for contact form, analytics, and WhatsApp
- Admin dashboard with Supabase Auth login
- Vercel static hosting config
- Deployment and production setup guide

## Quick Start

1. Create a Supabase project.
2. Install the Supabase CLI.
3. Copy `.env.example` to `.env.local` and fill in values.
4. Apply migrations:

```bash
supabase db push
```

5. Deploy Edge Functions:

```bash
supabase functions deploy send-contact-email
supabase functions deploy analytics
supabase functions deploy admin
```

6. Set function secrets:

```bash
supabase secrets set SUPABASE_URL=...
supabase secrets set SUPABASE_ANON_KEY=...
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=...
supabase secrets set RESEND_API_KEY=...
supabase secrets set ADMIN_NOTIFICATION_EMAIL=vmakitec@gmail.com
supabase secrets set FROM_EMAIL="VMAKITEC <noreply@your-domain.com>"
```

7. Add an admin user with Supabase Auth, then add the email to `admins`.

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the full production checklist.
