-- Create pop_messages storage bucket
-- Note: This needs to be executed via Supabase dashboard or CLI

-- Run this via Supabase SQL editor:
insert into storage.buckets (id, name, public) values ('pop_messages', 'pop_messages', true);

-- Create RLS policies for pop_messages bucket
create policy "Public can read pop_messages"
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'pop_messages');

create policy "Admins can upload to pop_messages"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'pop_messages' AND
  (auth.jwt() ->> 'email') IN (
    SELECT email FROM public.admins WHERE role = 'super_admin'
  )
);

create policy "Admins can delete from pop_messages"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'pop_messages' AND
  (auth.jwt() ->> 'email') IN (
    SELECT email FROM public.admins WHERE role = 'super_admin'
  )
);
