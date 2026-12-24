create or replace function public.kystik_release()
returns integer language sql stable security invoker set search_path = ''
as $$ select 20100 $$;
grant execute on function public.kystik_release() to anon, authenticated;
