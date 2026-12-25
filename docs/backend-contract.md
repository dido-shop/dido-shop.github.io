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

## Language

Every request body includes `lang`: `fr`, `en`, or `ar`. Missing or invalid `lang` is treated as `fr`.

Shop reads and admin list/detail reads return plain strings in that language. The server uses the selected language, then French when that text is empty.

Admin create and edit screens are the exception. `admin.product.get`, `admin.category.get`, and `admin.settings.get` return all three languages because those forms edit them. Saves send all three languages.

Database rows stay multilingual. Order line names stay stored as snapshots. Reads localize them.

The API returns only the fields the current screen uses. Delivery prices, shop-open, and hours may travel with the screen that needs them.

## Lists

Every list request sends `page`, starting at 1. The server owns the page size.

```json
{
  "products": [],
  "Item_count": 10,
  "page": 1,
  "page_size": 12,
  "page_count": 1
}
```

Use the collection key that matches the resource: `products`, `categories`, `orders`, `staff`, `notes`.

An empty page past the end returns an empty list and the real `Item_count`. The client then moves to the last valid page.

Filters and search are request fields. The browser does not download a full list and filter it.

Page sizes:

- Shop products: 12
- Shop categories: 12
- Admin orders: 6
- Admin products: 12
- Admin notes: 10
- Admin categories: 12
- Admin confirmers: 10

Homepage previews stay capped, not paged: 4 products and 4 categories, plus `Item_count`.

## Homepage

`POST /functions/v1/api` with `{ "action": "shop.home", "lang": "fr" }`

One request, one response. Hero text, hours, category names, and product text are strings in the requested language.

- `products.products` contains at most 4 available featured slim products.
- `products.Item_count` is the total available product count, used for the show-more button (`Item_count > 4`).
- `categories.categories` contains at most 4 shop categories that currently have at least one available product.
- `categories.Item_count` is the total listed shop-category count, used for the all-categories button (`Item_count > 4`).
- Default delivery prices in DB: home `800`, desk `600`.

A slim shop product contains `id`, `name`, `blurb`, `price`, `flags`, `available`, `category`, `mainColorId`, `packageCoeff`, `sizes`, and `colors` (`id`, `name`, `hex`, `image`, `focus`). List, cart, home, and related products use the small image. `shop.product` uses the large image.

Each catalog image has a large file and a small file. The browser compresses both, then uploads both to ImageKit. Lists show the small image. Product details show the large image. Local category library images follow the same split.

## Actions

Request body: `{ "action": "<name>", "lang": "fr", ...fields }`

Auth header for staff actions: `Authorization: Bearer <session_token>`

### Shop

- `shop.home`
- `shop.products` `{ page, category? }`
- `shop.categories` `{ page }`
- `shop.product` `{ id }` returns the full product, `shop_open`, and up to 4 related slim products
- `shop.cart` `{ productIds }` returns cart line fields for those products. The shop cart stores those fields locally and calls this action only after the language changes.
- `shop.settings` returns delivery prices, hours, and shop-open
- `shop.order.create` writes the order, its items, and the created-history row in one database transaction. The response returns `id`, `status`, and the backend totals: `subtotal`, `packages`, `deliveryPrice`, `total`, plus each item `price`. Customer details stay on the client for the confirmation page.
- `shop.order.receipt` `{ id, phone }` returns that confirmation again in the requested language

A shared product link uses `shop.product` only.

### Staff

- `staff.login` `{ username, password }`
- `staff.logout`
- `staff.session`
- `admin.dashboard` admin only. Counts, chart series, 6 latest slim order rows, and unavailable product rows.
- `admin.orders.list` `{ page, query?, status?, dateRange?, wilaya?, delivery? }`
- `admin.order.get` `{ id }` returns the slim order, the line products needed to edit it, and delivery prices. The screen uses this response and does not fetch the order again.
- `admin.order.status` `{ id, status }` returns the same order screen payload
- `admin.order.items` `{ id, items }` admin and confirmer. Returns the same order screen payload
- `admin.order.delete` `{ id }` admin only
- `admin.notes.list` `{ page, query?, author?, handled? }`. Payload also includes `authors` (`id`, `name`) for the notes filter.
- `admin.note.get` `{ id }` returns the note plus the same order screen payload. Opening a note from the list uses `admin.order.get` for the related order, which is the one screen request.
- `admin.note.create` `{ orderId, text }` returns the note and the updated order screen payload
- `admin.note.handled` `{ orderId, noteId, handled }` returns the note and the updated order screen payload
- `admin.note.delete` `{ orderId, noteId }` admin only. Returns the updated order screen payload
- `admin.products.list` `{ page, query?, availability?, category? }` admin and confirmer
- `admin.product.get` `{ id }` admin only, all three languages
- `admin.products.search` `{ query }` up to 8 slim matches, admin and confirmer
- `admin.product.save` admin only. After the new colors are stored, unused ImageKit files from replaced or removed colors are deleted.
- `admin.product.delete` `{ id }` admin only. After the product is deleted, its unused ImageKit files are deleted.
- `admin.categories.list` `{ page, query? }` admin only
- `admin.category.get` `{ id }` admin only, all three languages
- `admin.categories.options` admin only, `id` and localized `name`
- `admin.category.save` admin only
- `admin.category.delete` `{ id }` admin only
- `admin.settings.get` admin only, all three languages
- `admin.settings.save` admin only
- `admin.staff.list` `{ page, query?, status? }` admin only
- `admin.staff.save` admin only
- `imagekit.auth` admin only
- `imagekit.discard` `{ urls }` admin only. Deletes those ImageKit files only when no product color still uses them.
- `imagekit.cleanup` admin only. Deletes unreferenced ImageKit files whose names start with `dido-`.
- `admin.usage` admin only. Payload includes database size and, when ImageKit answers, current-month bandwidth plus media-library storage.

Order list rows contain `id`, `customer`, `phone`, localized `wilaya`, `total`, and `status`.

Admin product list rows contain `id`, `name`, `price`, `available`, `image`, and `focus`.

Confirmers may list/get orders, change allowed statuses, edit order products, and add or mark notes. Only the admin may delete a note. Product search is available to confirmers so they can edit order lines.

Status flow for confirmers:

- Nouvelle → Confirmée or Annulée
- Confirmée → Expédiée or Annulée
- Expédiée → Livrée
- Livrée and Annulée locked

Admin keeps full status control.

Date filters use `Africa/Algiers`.

## Schema

Use `docs/schema.sql` as the only schema. JSON i18n fields stay `{ fr, en, ar }` in the database.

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

UI chrome stays in the local translation tables. API text arrives already localized, except admin edit forms.

Page, category, and admin filters live in the hash query. `?lang=` is the language source of truth. Changing language refetches the current screen.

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
