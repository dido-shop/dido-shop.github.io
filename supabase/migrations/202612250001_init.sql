-- Dido Shop locked schema. SQL agent implements this exactly.

create extension if not exists pgcrypto;

create table if not exists categories (
  id text primary key,
  name jsonb not null,
  detail jsonb not null,
  image text not null,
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

-- Row Level Security
alter table categories enable row level security;
alter table products enable row level security;
alter table product_colors enable row level security;
alter table settings enable row level security;
alter table staff enable row level security;
alter table staff_sessions enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table order_notes enable row level security;
alter table order_history enable row level security;

grant select on categories, products, product_colors, settings to anon, authenticated;
revoke insert, update, delete, truncate on categories, products, product_colors, settings from anon, authenticated;
revoke all on staff, staff_sessions, orders, order_items, order_notes, order_history from anon, authenticated;

create policy categories_select_anon_authenticated
  on categories
  for select
  to anon, authenticated
  using (true);

create policy products_select_anon
  on products
  for select
  to anon
  using (available = true);

create policy products_select_authenticated
  on products
  for select
  to authenticated
  using (true);

create policy product_colors_select_anon
  on product_colors
  for select
  to anon
  using (
    exists (
      select 1
      from products
      where products.id = product_colors.product_id
        and products.available = true
    )
  );

create policy product_colors_select_authenticated
  on product_colors
  for select
  to authenticated
  using (true);

create policy settings_select_anon_authenticated
  on settings
  for select
  to anon, authenticated
  using (true);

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
