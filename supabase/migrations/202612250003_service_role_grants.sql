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
