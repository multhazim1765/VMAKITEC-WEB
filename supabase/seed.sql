-- Replace this email with the Supabase Auth user that should manage VMAKITEC.
insert into public.admins (email, role)
values ('vmakitec@gmail.com', 'super_admin')
on conflict (email) do update set role = excluded.role;
