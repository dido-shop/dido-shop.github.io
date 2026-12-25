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
