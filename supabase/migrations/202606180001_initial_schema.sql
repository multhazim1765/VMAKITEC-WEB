create extension if not exists "pgcrypto";

create table public.admins (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  role text not null default 'super_admin',
  created_at timestamptz not null default now(),
  constraint admins_email_format check (email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'),
  constraint admins_role_check check (role in ('super_admin'))
);

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  message text not null,
  status text not null default 'pending',
  source_page text not null default '/',
  selected_architecture text,
  automation_depth integer,
  user_agent text,
  ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contacts_name_length check (char_length(name) between 2 and 120),
  constraint contacts_email_format check (email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'),
  constraint contacts_message_length check (char_length(message) between 10 and 5000),
  constraint contacts_status_check check (status in ('pending', 'contacted', 'completed')),
  constraint contacts_depth_check check (automation_depth is null or automation_depth between 10 and 100)
);

create table public.analytics (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  page text not null,
  device text,
  browser text,
  metadata jsonb not null default '{}'::jsonb,
  ip_hash text,
  created_at timestamptz not null default now(),
  constraint analytics_event_type_check check (
    event_type in ('page_view', 'contact_submit', 'service_click', 'whatsapp_click', 'admin_login')
  ),
  constraint analytics_page_length check (char_length(page) between 1 and 500),
  constraint analytics_device_length check (device is null or char_length(device) <= 80),
  constraint analytics_browser_length check (browser is null or char_length(browser) <= 120)
);

create table public.rate_limits (
  id uuid primary key default gen_random_uuid(),
  bucket text not null,
  key_hash text not null,
  window_start timestamptz not null default now(),
  request_count integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bucket, key_hash, window_start)
);

create index contacts_created_at_idx on public.contacts (created_at desc);
create index contacts_status_idx on public.contacts (status);
create index contacts_email_idx on public.contacts (lower(email));
create index contacts_search_idx on public.contacts using gin (
  to_tsvector('english', coalesce(name, '') || ' ' || coalesce(email, '') || ' ' || coalesce(message, ''))
);

create index analytics_created_at_idx on public.analytics (created_at desc);
create index analytics_event_type_idx on public.analytics (event_type);
create index analytics_page_idx on public.analytics (page);
create index analytics_metadata_idx on public.analytics using gin (metadata);

create index admins_email_idx on public.admins (lower(email));
create index rate_limits_lookup_idx on public.rate_limits (bucket, key_hash, window_start desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_contacts_updated_at
before update on public.contacts
for each row execute function public.set_updated_at();

create trigger set_rate_limits_updated_at
before update on public.rate_limits
for each row execute function public.set_updated_at();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admins
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      and role = 'super_admin'
  );
$$;

revoke all on public.rate_limits from anon, authenticated;

alter table public.admins enable row level security;
alter table public.contacts enable row level security;
alter table public.analytics enable row level security;
alter table public.rate_limits enable row level security;

create policy "Admins can read admins"
on public.admins
for select
to authenticated
using (public.is_admin());

create policy "Admins can read contacts"
on public.contacts
for select
to authenticated
using (public.is_admin());

create policy "Admins can update contacts"
on public.contacts
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy "Admins can delete contacts"
on public.contacts
for delete
to authenticated
using (public.is_admin());

create policy "Admins can read analytics"
on public.analytics
for select
to authenticated
using (public.is_admin());

create policy "No direct public contact writes"
on public.contacts
for insert
to anon, authenticated
with check (false);

create policy "No direct public analytics writes"
on public.analytics
for insert
to anon, authenticated
with check (false);
