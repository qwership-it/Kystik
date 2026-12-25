create schema if not exists kystik_private;
revoke all on schema kystik_private from public;
grant usage on schema kystik_private to anon, authenticated;

-- One unclaimed envelope per owner/file. The file key never goes to the database in plaintext.
create table public.kystik_drops (
 owner uuid not null default auth.uid() references auth.users on delete cascade,
 file_id uuid not null,
 digest text not null unique check (digest ~ '^[0-9a-f]{64}$'),
 envelope text not null check(length(envelope) between 40 and 16384),
 expires timestamptz not null default (now()+interval '1 hour'),
 primary key(owner,file_id)
);
alter table public.kystik_drops enable row level security;
revoke all on public.kystik_drops from public, anon, authenticated;
grant select,insert,delete,update on public.kystik_drops to authenticated;
create policy manage_drops on public.kystik_drops for all to authenticated
using (owner=(select auth.uid()) and (select public.kystik_session_active()))
with check (owner=(select auth.uid()) and (select public.kystik_session_active()) and expires<=now()+interval '1 hour');
create function kystik_private.claim(ticket uuid) returns text language sql volatile security definer set search_path=''
as $$
  delete from public.kystik_drops
   where digest=encode(sha256(convert_to(ticket::text,'UTF8')),'hex') and expires>now()
   returning envelope
$$;
create function public.kystik_claim(ticket uuid) returns text language sql volatile security invoker set search_path=''
as $$ select kystik_private.claim(ticket) $$;
revoke all on function kystik_private.claim(uuid), public.kystik_claim(uuid) from public;
grant execute on function kystik_private.claim(uuid), public.kystik_claim(uuid) to anon, authenticated;

create table public.kystik_devices (
 owner uuid not null default auth.uid() references auth.users on delete cascade,
 device_key uuid not null,
 first_seen timestamptz not null default clock_timestamp(),
 system_name text not null check (system_name in ('Windows','Android','iOS','macOS','Linux','Web')),
 primary key(owner,device_key)
);
alter table public.kystik_devices enable row level security;
revoke all on public.kystik_devices from public,anon,authenticated;
grant select,insert(device_key,system_name) on public.kystik_devices to authenticated;
create policy known_devices on public.kystik_devices for select to authenticated
 using (owner=(select auth.uid()) and (select public.kystik_session_active()));
create policy new_device on public.kystik_devices for insert to authenticated
 with check (owner=(select auth.uid()) and (select public.kystik_session_active()));
create table public.kystik_bindings (
 owner uuid not null default auth.uid(),
 session_key uuid primary key default ((auth.jwt()->>'session_id')::uuid) references auth.sessions(id) on delete cascade,
 device_key uuid not null,
 foreign key(owner,device_key) references public.kystik_devices(owner,device_key) on delete cascade
);
alter table public.kystik_bindings enable row level security;
revoke all on public.kystik_bindings from public,anon,authenticated;
grant select,insert(device_key) on public.kystik_bindings to authenticated;
create policy own_bindings on public.kystik_bindings for select to authenticated using (owner=(select auth.uid()) and (select public.kystik_session_active()));
create policy bind_current on public.kystik_bindings for insert to authenticated
 with check (owner=(select auth.uid()) and session_key=((select auth.jwt())->>'session_id')::uuid and (select public.kystik_session_active()));
create index bindings_by_owner on public.kystik_bindings(owner,device_key);
create function public.kystik_register(device_id uuid, platform text) returns void language plpgsql security invoker set search_path=''
as $$
begin
  if not public.kystik_session_active() then raise exception 'inactive'; end if;
  insert into public.kystik_devices(device_key,system_name) values(device_id,platform) on conflict do nothing;
  insert into public.kystik_bindings(device_key) values(device_id) on conflict do nothing;
  delete from public.kystik_drops where owner=auth.uid() and expires<=now();
end;
$$;
revoke all on function public.kystik_register(uuid,text) from public,anon;
grant execute on function public.kystik_register(uuid,text) to authenticated;