alter table categories add column if not exists image_small text;
alter table product_colors add column if not exists image_small text;

update categories
set image_small = replace(image, '/categories/library/', '/categories/library/s/')
where coalesce(image_small, '') = ''
  and image like '%/categories/library/%'
  and image not like '%/categories/library/s/%';

update product_colors
set image_small = replace(image, '/products/', '/products/s/')
where coalesce(image_small, '') = ''
  and image like '%/products/%'
  and image not like '%/products/s/%'
  and image not like '%ik.imagekit.io%';
