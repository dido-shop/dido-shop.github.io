-- Fake-order guards, stored request IPs, and staff push subscriptions.
-- New order columns stay nullable so the current hosted function can keep creating orders until deploy.

alter table staff add column if not exists last_login_at timestamptz;
update staff set last_login_at = now() where last_login_at is null;

alter table orders add column if not exists client_ip text;
alter table orders add column if not exists forwarded_for text;
alter table orders add column if not exists user_agent text;
alter table orders add column if not exists consent boolean not null default false;

create index if not exists orders_client_ip_idx on orders(client_ip);
create index if not exists orders_phone_created_idx on orders(phone, created_at desc);

create table if not exists request_limits (
  bucket text primary key,
  hits integer not null default 0,
  window_start timestamptz not null default now()
);

create table if not exists staff_push_subscriptions (
  endpoint text primary key,
  staff_id text not null references staff(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists staff_push_staff_idx on staff_push_subscriptions(staff_id);

alter table request_limits enable row level security;
alter table staff_push_subscriptions enable row level security;

revoke all on request_limits, staff_push_subscriptions from public, anon, authenticated;
grant select, insert, update, delete on request_limits, staff_push_subscriptions to service_role;

create or replace function public.touch_rate_limit(p_bucket text, p_window_seconds integer, p_max integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hits integer;
  v_start timestamptz;
begin
  if p_bucket is null or length(trim(p_bucket)) = 0 then
    return true;
  end if;

  insert into request_limits (bucket, hits, window_start)
  values (p_bucket, 1, now())
  on conflict (bucket) do update
    set hits = case
      when request_limits.window_start <= now() - make_interval(secs => greatest(p_window_seconds, 1)) then 1
      else request_limits.hits + 1
    end,
    window_start = case
      when request_limits.window_start <= now() - make_interval(secs => greatest(p_window_seconds, 1)) then now()
      else request_limits.window_start
    end
  returning hits, window_start into v_hits, v_start;

  return v_hits <= greatest(p_max, 1);
end;
$$;

revoke all on function public.touch_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.touch_rate_limit(text, integer, integer) to service_role;

drop function if exists public.create_shop_order(
  text, text, text, text, text, text, text, integer, integer, integer, integer, timestamptz, jsonb
);

create or replace function public.create_shop_order(
  p_customer text,
  p_phone text,
  p_wilaya_code text,
  p_wilaya text,
  p_commune text,
  p_delivery text,
  p_note text,
  p_subtotal integer,
  p_packages integer,
  p_delivery_price integer,
  p_total integer,
  p_created_at timestamptz,
  p_items jsonb,
  p_client_ip text default '',
  p_forwarded_for text default '',
  p_user_agent text default '',
  p_consent boolean default false
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id text;
  v_attempt integer;
  v_item jsonb;
  v_index integer := 0;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart is empty';
  end if;

  for v_attempt in 1..5 loop
    v_id := 'DS-' || nextval('public.order_number_seq')::text;

    begin
      insert into orders (
        id, customer, phone, wilaya_code, wilaya, commune, delivery, note,
        status, subtotal, packages, delivery_price, total, created_at,
        client_ip, forwarded_for, user_agent, consent
      ) values (
        v_id, p_customer, p_phone, p_wilaya_code, p_wilaya, p_commune, p_delivery, coalesce(p_note, ''),
        'Nouvelle', p_subtotal, p_packages, p_delivery_price, p_total, coalesce(p_created_at, now()),
        nullif(p_client_ip, ''), nullif(p_forwarded_for, ''), nullif(p_user_agent, ''), coalesce(p_consent, false)
      );
      exit;
    exception
      when unique_violation then
        if v_attempt = 5 then
          raise;
        end if;
    end;
  end loop;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    insert into order_items (
      order_id, product_id, color_id, name, size, color, qty, price, sort_order
    ) values (
      v_id,
      nullif(v_item->>'product_id', ''),
      nullif(v_item->>'color_id', ''),
      coalesce(v_item->'name', '{}'::jsonb),
      coalesce(v_item->>'size', ''),
      v_item->'color',
      (v_item->>'qty')::integer,
      (v_item->>'price')::integer,
      v_index
    );
    v_index := v_index + 1;
  end loop;

  insert into order_history (
    id, order_id, at, actor_id, actor_name, actor_role, action, extra
  ) values (
    'evt-created-' || v_id,
    v_id,
    coalesce(p_created_at, now()),
    'shop',
    'Boutique',
    'shop',
    'created',
    '{}'::jsonb
  );

  return v_id;
end;
$$;

revoke all on function public.create_shop_order(
  text, text, text, text, text, text, text, integer, integer, integer, integer, timestamptz, jsonb, text, text, text, boolean
) from public, anon, authenticated;
grant execute on function public.create_shop_order(
  text, text, text, text, text, text, text, integer, integer, integer, integer, timestamptz, jsonb, text, text, text, boolean
) to service_role;
