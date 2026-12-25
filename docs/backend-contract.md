# Dido Shop backend contract

Locked by the coordinator. Every agent must follow this file. Do not invent a second schema, envelope, or route map.

## Stack

- Frontend: Vite React on GitHub Pages, hash routes, `base: './'`
- Backend: Supabase Postgres + Edge Function `api`
- Images: ImageKit. Files upload from the browser to ImageKit. Supabase stores URLs only.
- Shoppers have no accounts. Cart stays in `localStorage`.
- Staff login is username + password through the API. Passwords never return to the client.

## Envelope

Every API response uses this JSON envelope. HTTP status may still be 200/4xx/5xx, but the body is always:

```json
{
  "code": 2000,
  "status": "success",
  "payload": {}
}
```

Error example:

```json
{
  "code": 4001,
  "status": "error",
  "payload": {
    "message": "Unauthorized"
  }
}
```

Codes:

- `2000` success
- `4000` validation
- `4001` unauthorized
- `4003` forbidden
- `4004` not found
- `4090` conflict
- `5000` server error

List payloads always look like:

```json
{
  "products": [],
  "Item_count": 10
}
```

Use the collection key that matches the resource: `products`, `categories`, `orders`, `staff`, `notes`.

## Homepage

`POST /functions/v1/api` with `{ "action": "shop.home" }`

One request, one response:

```json
{
  "code": 2000,
  "status": "success",
  "payload": {
    "hero_section": {
      "kicker": { "fr": "", "en": "", "ar": "" },
      "title": { "fr": "", "en": "", "ar": "" },
      "season": { "fr": "", "en": "", "ar": "" },
      "text": { "fr": "", "en": "", "ar": "" }
    },
    "products": {
      "products": [],
      "Item_count": 12
    },
    "categories": {
      "categories": [],
      "Item_count": 5
    },
    "delivery_prices": {
      "home": 800,
      "desk": 600
    },
    "shop_open": true,
    "hours": { "fr": "", "en": "", "ar": "" }
  }
}
```

Rules:

- `products.products` contains at most 8 available featured products.
- `products.Item_count` is the **total available product count**, used for the show-more button (`Item_count > 8`).
- `categories.categories` contains shop categories that currently have at least one available product, in catalog order.
- `categories.Item_count` is the total listed shop-category count, used for the all-categories button (`Item_count > 4`).
- Default delivery prices in DB: home `800`, desk `600`.

## Actions

Request body: `{ "action": "<name>", ...fields }`

Auth header for staff actions: `Authorization: Bearer <session_token>`

### Shop

- `shop.home`
- `shop.catalog` optional `category`
- `shop.product` requires `id`
- `shop.settings`
- `shop.order.create` writes the order, its items, and the created-history row in one database transaction.

### Staff

- `staff.login` `{ username, password }`
- `staff.logout`
- `staff.session`
- `admin.dashboard` admin only
- `admin.orders.list` returns order summaries with items and notes. Full history is loaded by `admin.order.get`.
- `admin.order.get` `{ id }`
- `admin.order.status` `{ id, status }`
- `admin.order.items` `{ id, items }` admin and confirmer
- `admin.order.delete` `{ id }` admin only
- `admin.notes.list`
- `admin.note.create` `{ orderId, text }`
- `admin.note.handled` `{ orderId, noteId, handled }`
- `admin.note.delete` `{ orderId, noteId }` admin only
- `admin.products.list` admin and confirmer
- `admin.product.save` admin only. After the new colors are stored, unused ImageKit files from replaced or removed colors are deleted.
- `admin.product.delete` `{ id }` admin only. After the product is deleted, its unused ImageKit files are deleted.
- `admin.categories.list` admin only
- `admin.category.save` admin only
- `admin.category.delete` `{ id }` admin only
- `admin.settings.get` admin only
- `admin.settings.save` admin only
- `admin.staff.list` admin only
- `admin.staff.save` admin only
- `imagekit.auth` admin only
- `imagekit.discard` `{ urls }` admin only. Deletes those ImageKit files only when no product color still uses them.
- `imagekit.cleanup` admin only. Deletes unreferenced ImageKit files whose names start with `dido-`.
- `admin.usage` admin only. Payload includes database size and, when ImageKit answers, current-month bandwidth plus media-library storage.

Confirmers may list/get orders, change allowed statuses, edit order products, and add or mark notes. Only the admin may delete a note. Product list is read-only for confirmers so they can edit order lines.

Status flow for confirmers:

- Nouvelle → Confirmée or Annulée
- Confirmée → Expédiée or Annulée
- Expédiée → Livrée
- Livrée and Annulée locked

Admin keeps full status control.

## Schema

Use `docs/schema.sql` as the only schema. JSON i18n fields stay `{ fr, en, ar }`.

Tables:

- `categories`
- `products`
- `product_colors`
- `settings` single row `id = 1`
- `staff`
- `staff_sessions`
- `orders`
- `order_items`
- `order_notes`
- `order_history`

Public RLS: anon can read available catalog and settings. Writes go through the Edge Function with the service role.

## Frontend mapping

Keep the current UI field names after unwrapping:

- settings: `homePrice`, `deskPrice`, `hours`, `heroKicker`, `heroTitle`, `heroSeason`, `heroText`, `shopOpen`
- product/category/order objects stay compatible with the current React pages

## Secrets

Never put these in frontend code or GitHub Pages:

- Supabase service role key
- ImageKit private key
- staff password hashes

Frontend may contain:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_IMAGEKIT_PUBLIC_KEY`
- `VITE_IMAGEKIT_URL_ENDPOINT`
