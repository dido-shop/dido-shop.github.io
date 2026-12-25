-- Service-role helpers so Edge Functions can verify and hash staff passwords
-- without a direct database URL.

create or replace function public.verify_staff_login(p_username text, p_password text)
returns table (
  id text,
  name text,
  username text,
  role text,
  active boolean
)
language sql
security definer
set search_path = public, extensions
as $$
  select staff.id, staff.name, staff.username, staff.role, staff.active
  from staff
  where lower(staff.username) = lower(trim(p_username))
    and staff.active = true
    and staff.password_hash = crypt(p_password, staff.password_hash)
  limit 1;
$$;

create or replace function public.hash_staff_password(p_password text)
returns text
language sql
security definer
set search_path = public, extensions
as $$
  select crypt(p_password, gen_salt('bf'));
$$;

revoke all on function public.verify_staff_login(text, text) from public, anon, authenticated;
revoke all on function public.hash_staff_password(text) from public, anon, authenticated;
grant execute on function public.verify_staff_login(text, text) to service_role;
grant execute on function public.hash_staff_password(text) to service_role;
