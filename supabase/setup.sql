-- Run once in the SQL Editor of your own Supabase project.
create table if not exists public.noctis_vaults (
  owner uuid primary key default auth.uid() references auth.users on delete cascade,
  revision uuid not null,
  box jsonb not null
);
alter table public.noctis_vaults enable row level security;
revoke all on public.noctis_vaults from public, anon, authenticated;
grant select,insert,update on public.noctis_vaults to authenticated;
drop policy if exists own_vault on public.noctis_vaults;
create policy own_vault on public.noctis_vaults for all to authenticated
 using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

insert into storage.buckets(id, name, public, file_size_limit)
 values ('noctis-private','noctis-private',false,52428800)
 on conflict (id) do update set public=false;
drop policy if exists own_noctis_files on storage.objects;
create policy own_noctis_files on storage.objects for all to authenticated
 using (bucket_id='noctis-private' and (storage.foldername(name))[1]=(select auth.uid())::text)
 with check (bucket_id='noctis-private' and (storage.foldername(name))[1]=(select auth.uid())::text);
