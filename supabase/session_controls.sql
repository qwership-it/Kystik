create or replace function public.kystik_session_active()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from auth.sessions s
    where s.id = (auth.jwt()->>'session_id')::uuid and s.user_id = auth.uid()
      and (s.not_after is null or s.not_after > now()));
$$;

create or replace function public.kystik_session_list()
returns table (session_key uuid, device text, browser_name text, last_seen timestamptz, is_current boolean)
language sql stable security definer set search_path = ''
as $$
  select s.id, case
    when s.user_agent ilike '%Android%' then 'Android'
    when s.user_agent ~* '(iPhone|iPad)' then 'iOS'
    when s.user_agent ilike '%Windows%' then 'Windows'
    when s.user_agent ilike '%Macintosh%' then 'macOS'
    when s.user_agent ilike '%Linux%' then 'Linux'
    else 'Web' end,
    case when s.user_agent ilike '%Edg/%' then 'Edge'
      when s.user_agent ilike '%Firefox/%' then 'Firefox'
      when s.user_agent ilike '%Chrome/%' then 'Chrome'
      when s.user_agent ilike '%Safari/%' then 'Safari'
      else 'Kystik' end,
    coalesce(s.refreshed_at,s.created_at),
    s.id = (auth.jwt()->>'session_id')::uuid
  from auth.sessions s
  where s.user_id = auth.uid() and (s.not_after is null or s.not_after > now())
    and public.kystik_session_active()
  order by 5 desc,4 desc;
$$;

create or replace function public.kystik_end_session(target_session uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not public.kystik_session_active() then return false; end if;
  delete from auth.sessions s
    where s.user_id = auth.uid() and s.id = target_session
      and s.id <> (auth.jwt()->>'session_id')::uuid;
  return found;
end;
$$;
revoke all on function public.kystik_session_active(), public.kystik_session_list(), public.kystik_end_session(uuid) from public, anon;
grant execute on function public.kystik_session_active(), public.kystik_session_list(), public.kystik_end_session(uuid) to authenticated;

create policy kystik_active_vault on public.noctis_vaults as restrictive
for all to authenticated using ((select public.kystik_session_active()))
with check ((select public.kystik_session_active()));
create policy kystik_active_files on storage.objects as restrictive
for all to authenticated using (bucket_id <> 'noctis-private' or (select public.kystik_session_active()))
with check (bucket_id <> 'noctis-private' or (select public.kystik_session_active()));
