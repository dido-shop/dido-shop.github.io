-- Admin-only usage readout for the free-plan monitors.
-- Edge Functions call this with the service role.

create or replace function public.admin_usage_stats()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  db_bytes bigint;
  store_bytes bigint := 0;
begin
  db_bytes := pg_database_size(current_database());
  begin
    execute 'select coalesce(sum((metadata->>''size'')::bigint), 0) from storage.objects'
      into store_bytes;
  exception
    when undefined_table then
      store_bytes := 0;
    when others then
      store_bytes := 0;
  end;
  return json_build_object(
    'database_bytes', db_bytes,
    'storage_bytes', coalesce(store_bytes, 0)
  );
end;
$$;

revoke all on function public.admin_usage_stats() from public, anon, authenticated;
grant execute on function public.admin_usage_stats() to service_role;
