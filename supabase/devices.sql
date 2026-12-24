create or replace function public.kystik_devices()
returns table (device text, last_seen timestamptz, is_current boolean)
language sql stable security definer set search_path = ''
as $$
  select case
    when s.user_agent ilike '%Android%' then 'Android'
    when s.user_agent ~* '(iPhone|iPad)' then 'iOS'
    when s.user_agent ilike '%Windows%' then 'Windows'
    when s.user_agent ilike '%Macintosh%' then 'macOS'
    when s.user_agent ilike '%Linux%' then 'Linux'
    else 'Web' end,
    coalesce(s.refreshed_at, s.created_at),
    s.id::text = auth.jwt()->>'session_id'
  from auth.sessions s
  where s.user_id = auth.uid()
    and (s.not_after is null or s.not_after > now())
    and exists (select 1 from auth.sessions me where me.user_id = auth.uid()
                and me.id::text = auth.jwt()->>'session_id')
  order by 3 desc, 2 desc
$$;
revoke all on function public.kystik_devices() from public, anon;
grant execute on function public.kystik_devices() to authenticated;
