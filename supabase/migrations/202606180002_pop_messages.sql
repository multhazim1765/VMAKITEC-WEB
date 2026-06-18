-- Create pop_messages table
create table public.pop_messages (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content_type text not null, -- 'text', 'image', 'carousel'
  text_content text,
  images jsonb not null default '[]'::jsonb, -- Array of {url, alt_text}
  is_active boolean not null default true,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pop_messages_content_type_check check (content_type in ('text', 'image', 'carousel')),
  constraint pop_messages_text_length check (text_content is null or char_length(text_content) <= 2000)
);

-- Create index for active messages
create index pop_messages_active_idx on public.pop_messages (is_active, display_order);

-- Enable RLS
alter table public.pop_messages enable row level security;

-- Admin can read active pop messages (public)
create policy "Anyone can read active pop messages"
on public.pop_messages
for select
to anon, authenticated
using (is_active = true);

-- Admin can manage all pop messages
create policy "Admins can read all pop messages"
on public.pop_messages
for select
to authenticated
using (public.is_admin());

create policy "Admins can create pop messages"
on public.pop_messages
for insert
to authenticated
with check (public.is_admin());

create policy "Admins can update pop messages"
on public.pop_messages
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy "Admins can delete pop messages"
on public.pop_messages
for delete
to authenticated
using (public.is_admin());

-- Trigger to update updated_at
create trigger set_pop_messages_updated_at
before update on public.pop_messages
for each row execute function public.set_updated_at();
