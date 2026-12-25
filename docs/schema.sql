-- Dido Shop locked schema. SQL agent implements this exactly.

create extension if not exists pgcrypto;

create table if not exists categories (
  id text primary key,
  name jsonb not null,
  detail jsonb not null,
  image text not null,
  image_small text,
  sort_order integer not null default 0
);

create table if not exists products (
  id text primary key,
  category_id text not null references categories(id),
  name jsonb not null,
  blurb jsonb not null,
  description jsonb not null,
  material jsonb not null,
  cut jsonb not null,
  care jsonb not null,
  price integer not null check (price >= 0),
  flags text[] not null default '{}',
  available boolean not null default true,
  package_num integer not null default 1,
  package_den integer not null default 1,
  main_color_id text,
  sizes text[] not null default '{}',
  sort_order integer not null default 0
);

create table if not exists product_colors (
  product_id text not null references products(id) on delete cascade,
  id text not null,
  name jsonb not null,
  hex text not null,
  image text not null,
  image_small text,
  focus text not null default 'center',
  sort_order integer not null default 0,
  primary key (product_id, id)
);

create table if not exists settings (
  id integer primary key default 1 check (id = 1),
  home_price integer not null default 800,
  desk_price integer not null default 600,
  hours jsonb not null,
  hero_kicker jsonb not null,
  hero_title jsonb not null,
  hero_season jsonb not null,
  hero_text jsonb not null,
  shop_open boolean not null default true
);

create table if not exists staff (
  id text primary key,
  name text not null,
  username text not null unique,
  password_hash text not null,
  role text not null check (role in ('admin', 'confirmer')),
  active boolean not null default true
);

create table if not exists staff_sessions (
  token text primary key,
  staff_id text not null references staff(id) on delete cascade,
  expires_at timestamptz not null
);

create table if not exists orders (
  id text primary key,
  customer text not null,
  phone text not null,
  wilaya_code text,
  wilaya text not null,
  commune text not null,
  delivery text not null check (delivery in ('À domicile', 'Au bureau')),
  note text not null default '',
  status text not null check (status in ('Nouvelle', 'Confirmée', 'Expédiée', 'Livrée', 'Annulée')),
  subtotal integer not null default 0,
  packages integer not null default 1,
  delivery_price integer not null default 0,
  total integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists order_items (
  id bigserial primary key,
  order_id text not null references orders(id) on delete cascade,
  product_id text,
  color_id text,
  name jsonb not null,
  size text not null,
  color jsonb,
  qty integer not null check (qty > 0),
  price integer not null,
  sort_order integer not null default 0
);

create table if not exists order_notes (
  id text primary key,
  order_id text not null references orders(id) on delete cascade,
  text text not null,
  handled boolean not null default false,
  author_id text,
  author_name text,
  author_role text,
  created_at timestamptz not null default now()
);

create table if not exists order_history (
  id text primary key,
  order_id text not null references orders(id) on delete cascade,
  at timestamptz not null default now(),
  actor_id text,
  actor_name text,
  actor_role text,
  action text not null,
  extra jsonb not null default '{}'::jsonb
);

create index if not exists products_category_idx on products(category_id);
create index if not exists products_available_idx on products(available);
create index if not exists orders_status_idx on orders(status);
create index if not exists orders_created_idx on orders(created_at desc);
create index if not exists order_items_order_idx on order_items(order_id);
create index if not exists order_notes_order_idx on order_notes(order_id);
create index if not exists staff_sessions_staff_idx on staff_sessions(staff_id);

-- Newer hosted projects do not grant table access to service_role by default.
-- The Edge Function uses the service role, which bypasses RLS but still needs table privileges.
grant select, insert, update, delete on
  categories,
  products,
  product_colors,
  settings,
  staff,
  staff_sessions,
  orders,
  order_items,
  order_notes,
  order_history
to service_role;
grant usage, select on sequence order_items_id_seq to service_role;

-- Admin usage monitors. Callable only with the service role.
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

-- Next shop order number comes from a sequence, not a scan of existing orders.
create sequence if not exists public.order_number_seq;

select setval(
  'public.order_number_seq',
  greatest(
    coalesce(
      (
        select max(
          case
            when id ~ '^DS-[0-9]+$' then substring(id from 4)::integer
            else null
          end
        )
        from public.orders
      ),
      1100
    ),
    1100
  ),
  true
);

-- Create a shop order, its items, and the created-history row in one transaction.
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
  p_items jsonb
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
        status, subtotal, packages, delivery_price, total, created_at
      ) values (
        v_id, p_customer, p_phone, p_wilaya_code, p_wilaya, p_commune, p_delivery, coalesce(p_note, ''),
        'Nouvelle', p_subtotal, p_packages, p_delivery_price, p_total, coalesce(p_created_at, now())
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
  text, text, text, text, text, text, text, integer, integer, integer, integer, timestamptz, jsonb
) from public, anon, authenticated;
grant execute on function public.create_shop_order(
  text, text, text, text, text, text, text, integer, integer, integer, integer, timestamptz, jsonb
) to service_role;

revoke all on sequence public.order_number_seq from public, anon, authenticated;
grant usage, select on sequence public.order_number_seq to service_role;
