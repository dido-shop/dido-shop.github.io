-- Dido Shop seed. Catalog, staff, settings, and sample orders.
set search_path = public, extensions;

-- categories
insert into categories (id, name, detail, image, sort_order) values (
  'pullovers', '{"fr":"Pullovers","en":"Sweaters","ar":"كنزات"}'::jsonb, '{"fr":"Mailles & pulls oversize","en":"Knits & oversized sweaters","ar":"حياكة وكنزات واسعة"}'::jsonb, './categories/library/sweaters.webp', 0
);
insert into categories (id, name, detail, image, sort_order) values (
  'hoodies', '{"fr":"Hoodies","en":"Hoodies","ar":"هوديز"}'::jsonb, '{"fr":"Sweats à capuche","en":"Hooded sweatshirts","ar":"كنزات بقلنسوة"}'::jsonb, './categories/library/hoodies.webp', 1
);
insert into categories (id, name, detail, image, sort_order) values (
  'vestes', '{"fr":"Vestes","en":"Jackets","ar":"سترات"}'::jsonb, '{"fr":"Vestes & blousons","en":"Jackets & outer layers","ar":"سترات وجاكيتات"}'::jsonb, './categories/library/jackets.webp', 2
);
insert into categories (id, name, detail, image, sort_order) values (
  'nouveautes', '{"fr":"Nouveautés","en":"New in","ar":"جديد"}'::jsonb, '{"fr":"Nos dernières pièces","en":"Our latest pieces","ar":"أحدث قطعنا"}'::jsonb, './categories/library/nouveautes.webp', 3
);
insert into categories (id, name, detail, image, sort_order) values (
  'cardigans', '{"fr":"Cardigans","en":"Cardigans","ar":"كارديغان"}'::jsonb, '{"fr":"Mailles ouvertes","en":"Open knits","ar":"حياكة مفتوحة"}'::jsonb, './categories/library/cardigans.webp', 4
);
insert into categories (id, name, detail, image, sort_order) values (
  'ensembles', '{"fr":"Ensembles","en":"Sets","ar":"أطقم"}'::jsonb, '{"fr":"Looks complets","en":"Complete looks","ar":"إطلالات كاملة"}'::jsonb, './categories/library/modest.webp', 5
);

-- products
insert into products (id, category_id, name, blurb, description, material, cut, care, price, flags, available, package_num, package_den, main_color_id, sizes, sort_order) values (
  'pull-oversize', 'pullovers', '{"fr":"Pull oversize bleu ciel","en":"Sky-blue oversized sweater","ar":"كنزة واسعة أزرق سماوي"}'::jsonb, '{"fr":"Maille douce, coupe ample","en":"Soft knit, generous fit","ar":"حياكة ناعمة، قصة واسعة"}'::jsonb, '{"fr":"Un pull oversize en maille douce, facile à porter au quotidien. La coupe ample garde la chaleur sans alourdir la silhouette.","en":"An oversized sweater in a soft knit, easy to wear every day. The generous cut keeps the warmth without weighing the silhouette down.","ar":"كنزة واسعة من حياكة ناعمة، سهلة للارتداء يومياً. القصة الواسعة تحافظ على الدفء دون إثقال القوام."}'::jsonb, '{"fr":"Maille douce","en":"Soft knit","ar":"حياكة ناعمة"}'::jsonb, '{"fr":"Oversize","en":"Oversized","ar":"واسع"}'::jsonb, '{"fr":"Lavage à 30°","en":"Wash at 30°","ar":"غسل على 30°"}'::jsonb, 2900, ARRAY['Best-seller']::text[], true, 1, 3, 'bleu', ARRAY['S', 'M', 'L', 'XL']::text[], 0
);
insert into products (id, category_id, name, blurb, description, material, cut, care, price, flags, available, package_num, package_den, main_color_id, sizes, sort_order) values (
  'hoodie-noir', 'hoodies', '{"fr":"Hoodie oversize noir","en":"Black oversized hoodie","ar":"هودي واسع أسود"}'::jsonb, '{"fr":"Capuche large, molleton chaud","en":"Wide hood, warm fleece","ar":"قلنسوة واسعة، صوف دافئ"}'::jsonb, '{"fr":"Hoodie oversize en molleton, avec une capuche large et une coupe décontractée. Une pièce simple pour les journées fraîches.","en":"An oversized fleece hoodie with a wide hood and a relaxed cut. A simple piece for cooler days.","ar":"هودي واسع من الصوف، بقلنسوة واسعة وقصة مريحة. قطعة بسيطة للأيام الباردة."}'::jsonb, '{"fr":"Molleton","en":"Fleece","ar":"صوف"}'::jsonb, '{"fr":"Oversize","en":"Oversized","ar":"واسع"}'::jsonb, '{"fr":"Lavage à 30°","en":"Wash at 30°","ar":"غسل على 30°"}'::jsonb, 3200, ARRAY['Tendance']::text[], true, 1, 4, 'noir', ARRAY['S', 'M', 'L', 'XL']::text[], 1
);
insert into products (id, category_id, name, blurb, description, material, cut, care, price, flags, available, package_num, package_den, main_color_id, sizes, sort_order) values (
  'pull-imprime', 'pullovers', '{"fr":"Pull maille rouge","en":"Red knit sweater","ar":"كنزة حمراء محبوكة"}'::jsonb, '{"fr":"Maille torsadée, teinte vive","en":"Cable knit, vivid shade","ar":"حياكة مجدولة، لون حي"}'::jsonb, '{"fr":"Pull en maille torsadée, dans un rouge profond. Il apporte de la couleur à une tenue d’hiver tout en restant confortable.","en":"A cable-knit sweater in a deep red. It brings colour to a winter outfit while staying comfortable.","ar":"كنزة بحياكة مجدولة، بلون أحمر عميق. تضيف لوناً إلى إطلالة الشتاء مع بقائها مريحة."}'::jsonb, '{"fr":"Maille torsadée","en":"Cable knit","ar":"حياكة مجدولة"}'::jsonb, '{"fr":"Regular","en":"Regular","ar":"عادي"}'::jsonb, '{"fr":"Lavage à 30°","en":"Wash at 30°","ar":"غسل على 30°"}'::jsonb, 2900, ARRAY['Nouveauté']::text[], true, 1, 3, 'rouge', ARRAY['S', 'M', 'L', 'XL']::text[], 2
);
insert into products (id, category_id, name, blurb, description, material, cut, care, price, flags, available, package_num, package_den, main_color_id, sizes, sort_order) values (
  'veste-zippee', 'vestes', '{"fr":"Veste doudoune beige","en":"Beige puffer jacket","ar":"سترة منفوخة بيج"}'::jsonb, '{"fr":"Chaleur légère pour l’hiver","en":"Light warmth for winter","ar":"دفء خفيف للشتاء"}'::jsonb, '{"fr":"Doudoune beige, légère et chaude, avec une fermeture zippée. Pensée pour les sorties d’hiver sans perdre en allure.","en":"A beige puffer, light and warm, with a zip closure. Made for winter outings without losing polish.","ar":"سترة منفوخة بيج، خفيفة ودافئة، بسحّاب. مصممة لخروج الشتاء دون فقدان الأناقة."}'::jsonb, '{"fr":"Doudoune légère","en":"Light puffer","ar":"سترة منفوخة خفيفة"}'::jsonb, '{"fr":"Regular","en":"Regular","ar":"عادي"}'::jsonb, '{"fr":"Nettoyage délicat","en":"Gentle clean","ar":"تنظيف لطيف"}'::jsonb, 3500, ARRAY['Coup de cœur', 'Nouveauté']::text[], true, 1, 2, 'beige', ARRAY['S', 'M', 'L', 'XL']::text[], 3
);
insert into products (id, category_id, name, blurb, description, material, cut, care, price, flags, available, package_num, package_den, main_color_id, sizes, sort_order) values (
  'hoodie-creme', 'hoodies', '{"fr":"Hoodie beige","en":"Beige hoodie","ar":"هودي بيج"}'::jsonb, '{"fr":"Capuche douce, coupe décontractée","en":"Soft hood, relaxed fit","ar":"قلنسوة ناعمة، قصة مريحة"}'::jsonb, '{"fr":"Hoodie beige à capuche, doux et facile à assortir. Une base neutre pour un look confortable et soigné.","en":"A beige hooded sweatshirt, soft and easy to match. A neutral base for a comfortable, polished look.","ar":"هودي بيج بقلنسوة، ناعم وسهل التنسيق. قاعدة محايدة لإطلالة مريحة وأنيقة."}'::jsonb, '{"fr":"Molleton doux","en":"Soft fleece","ar":"صوف ناعم"}'::jsonb, '{"fr":"Regular","en":"Regular","ar":"عادي"}'::jsonb, '{"fr":"Lavage à 30°","en":"Wash at 30°","ar":"غسل على 30°"}'::jsonb, 3400, ARRAY['Nouveauté']::text[], true, 1, 4, 'beige', ARRAY['S', 'M', 'L', 'XL']::text[], 4
);
insert into products (id, category_id, name, blurb, description, material, cut, care, price, flags, available, package_num, package_den, main_color_id, sizes, sort_order) values (
  'pull-rose', 'pullovers', '{"fr":"Pull maille rose","en":"Pink knit sweater","ar":"كنزة وردية محبوكة"}'::jsonb, '{"fr":"Maille torsadée, teinte poudrée","en":"Cable knit, powder shade","ar":"حياكة مجدولة، لون بودري"}'::jsonb, '{"fr":"Pull en maille torsadée. Une pièce douce, chaude, et facile à porter avec un jean ou une jupe.","en":"A cable-knit sweater. Soft, warm, and easy to wear with jeans or a skirt.","ar":"كنزة بحياكة مجدولة. قطعة ناعمة ودافئة، سهلة الارتداء مع جينز أو تنورة."}'::jsonb, '{"fr":"Maille torsadée","en":"Cable knit","ar":"حياكة مجدولة"}'::jsonb, '{"fr":"Regular","en":"Regular","ar":"عادي"}'::jsonb, '{"fr":"Lavage à 30°","en":"Wash at 30°","ar":"غسل على 30°"}'::jsonb, 2700, '{}'::text[], true, 1, 3, 'rose', ARRAY['S', 'M', 'L', 'XL']::text[], 5
);
insert into products (id, category_id, name, blurb, description, material, cut, care, price, flags, available, package_num, package_den, main_color_id, sizes, sort_order) values (
  'pull-creme', 'cardigans', '{"fr":"Pull maille crème","en":"Cream knit sweater","ar":"كنزة كريمية محبوكة"}'::jsonb, '{"fr":"Basique chaud pour tous les jours","en":"A warm everyday basic","ar":"أساسي دافئ لكل يوم"}'::jsonb, '{"fr":"Pull crème en maille, coupe confortable et teinte claire. Un basique d’hiver à garder toute la saison.","en":"A cream knit sweater with a comfortable cut and a light shade. A winter basic to keep all season.","ar":"كنزة كريمية محبوكة، قصة مريحة ولون فاتح. أساسي شتوي يبقى طوال الموسم."}'::jsonb, '{"fr":"Maille","en":"Knit","ar":"حياكة"}'::jsonb, '{"fr":"Regular","en":"Regular","ar":"عادي"}'::jsonb, '{"fr":"Lavage à 30°","en":"Wash at 30°","ar":"غسل على 30°"}'::jsonb, 2600, '{}'::text[], true, 1, 3, 'creme', ARRAY['S', 'M', 'L', 'XL']::text[], 6
);
insert into products (id, category_id, name, blurb, description, material, cut, care, price, flags, available, package_num, package_den, main_color_id, sizes, sort_order) values (
  'pull-anthracite', 'pullovers', '{"fr":"Pull maille anthracite","en":"Charcoal knit sweater","ar":"كنزة رمادية فحمية"}'::jsonb, '{"fr":"Ton profond, facile à assortir","en":"Deep tone, easy to match","ar":"لون عميق، سهل التنسيق"}'::jsonb, '{"fr":"Pull anthracite en maille épaisse. Un ton profond, simple à associer, pour un hiver plus habillé.","en":"A charcoal sweater in a thick knit. A deep tone, simple to pair, for a more dressed winter.","ar":"كنزة فحمية بحياكة سميكة. لون عميق وسهل التنسيق لشتاء أكثر أناقة."}'::jsonb, '{"fr":"Maille épaisse","en":"Thick knit","ar":"حياكة سميكة"}'::jsonb, '{"fr":"Regular","en":"Regular","ar":"عادي"}'::jsonb, '{"fr":"Lavage à 30°","en":"Wash at 30°","ar":"غسل على 30°"}'::jsonb, 2700, '{}'::text[], false, 1, 3, 'anthracite', ARRAY['S', 'M', 'L', 'XL']::text[], 7
);

-- product_colors
insert into product_colors (product_id, id, name, hex, image, focus, sort_order) values (
  'pull-oversize', 'bleu', '{"fr":"Bleu ciel","en":"Sky blue","ar":"أزرق سماوي"}'::jsonb, '#9eb7c9', './products/pull-oversize.webp', 'center 18%', 0
);
insert into product_colors (product_id, id, name, hex, image, focus, sort_order) values (
  'hoodie-noir', 'noir', '{"fr":"Noir","en":"Black","ar":"أسود"}'::jsonb, '#1c1412', './products/hoodie-noir.webp', 'center 28%', 0
);
insert into product_colors (product_id, id, name, hex, image, focus, sort_order) values (
  'pull-imprime', 'rouge', '{"fr":"Rouge","en":"Red","ar":"أحمر"}'::jsonb, '#b4232c', './products/pull-imprime.webp', 'center 30%', 0
);
insert into product_colors (product_id, id, name, hex, image, focus, sort_order) values (
  'veste-zippee', 'beige', '{"fr":"Beige","en":"Beige","ar":"بيج"}'::jsonb, '#d8c3a5', './products/veste-zippee.webp', 'center 35%', 0
);
insert into product_colors (product_id, id, name, hex, image, focus, sort_order) values (
  'hoodie-creme', 'beige', '{"fr":"Beige","en":"Beige","ar":"بيج"}'::jsonb, '#d9c4b0', './products/hoodie-creme.webp', 'center 32%', 0
);
insert into product_colors (product_id, id, name, hex, image, focus, sort_order) values (
  'pull-rose', 'rose', '{"fr":"Rose","en":"Pink","ar":"وردي"}'::jsonb, '#e3a0ae', './products/pull-rose.webp', 'center 22%', 0
);
insert into product_colors (product_id, id, name, hex, image, focus, sort_order) values (
  'pull-rose', 'creme', '{"fr":"Crème","en":"Cream","ar":"كريمي"}'::jsonb, '#e7d3c4', './products/pull-creme.webp', 'center 28%', 1
);
insert into product_colors (product_id, id, name, hex, image, focus, sort_order) values (
  'pull-creme', 'creme', '{"fr":"Crème","en":"Cream","ar":"كريمي"}'::jsonb, '#e7d3c4', './products/pull-creme.webp', 'center 28%', 0
);
insert into product_colors (product_id, id, name, hex, image, focus, sort_order) values (
  'pull-anthracite', 'anthracite', '{"fr":"Anthracite","en":"Charcoal","ar":"رمادي فحمي"}'::jsonb, '#4d4a4a', './products/pull-anthracite.webp', '28% center', 0
);

-- settings
insert into settings (id, home_price, desk_price, hours, hero_kicker, hero_title, hero_season, hero_text, shop_open) values (
  1, 800, 600, '{"fr":"Tous les jours, 9h — 20h","en":"Every day, 9am — 8pm","ar":"كل يوم، 9 ص — 8 م"}'::jsonb, '{"fr":"Nouvelle saison","en":"New season","ar":"موسم جديد"}'::jsonb, '{"fr":"Collection","en":"Collection","ar":"مجموعة"}'::jsonb, '{"fr":"Hiver","en":"Winter","ar":"الشتاء"}'::jsonb, '{"fr":"Des pièces chaudes, tendance et confortables pour un style féminin et moderne.","en":"Warm, on-trend and comfortable pieces for a feminine, modern style.","ar":"قطع دافئة ورائجة ومريحة لأسلوب أنثوي وعصري."}'::jsonb, true
);

-- staff
insert into staff (id, name, username, password_hash, role, active) values (
  'admin', 'Admin', 'admin', crypt('dido', gen_salt('bf')), 'admin', true
);
insert into staff (id, name, username, password_hash, role, active) values (
  'staff-amina', 'Amina', 'confirm', crypt('dido', gen_salt('bf')), 'confirmer', true
);

-- orders
insert into orders (id, customer, phone, wilaya_code, wilaya, commune, delivery, note, status, subtotal, packages, delivery_price, total, created_at) values (
  'DS-1048', 'Samira B.', '0550 12 34 56', '16', 'Alger', 'Hydra', 'À domicile', '', 'Nouvelle', 2900, 1, 650, 3550, '2026-12-23 10:00:00+01'::timestamptz
);
insert into order_items (order_id, product_id, color_id, name, size, color, qty, price, sort_order) values (
  'DS-1048', 'pull-oversize', 'bleu', '{"fr":"Pull oversize bleu ciel","en":"Sky-blue oversized sweater","ar":"كنزة واسعة أزرق سماوي"}'::jsonb, 'M', '{"fr":"Bleu ciel","en":"Sky blue","ar":"أزرق سماوي"}'::jsonb, 1, 2900, 0
);
insert into order_history (id, order_id, at, actor_id, actor_name, actor_role, action, extra) values (
  'evt-created-DS-1048', 'DS-1048', '2026-12-23 10:00:00+01'::timestamptz, 'shop', 'Boutique', 'shop', 'created', '{}'::jsonb
);
insert into orders (id, customer, phone, wilaya_code, wilaya, commune, delivery, note, status, subtotal, packages, delivery_price, total, created_at) values (
  'DS-1047', 'Nour E.', '0661 22 18 90', '31', 'Oran', 'Oran', 'Au bureau', '', 'Confirmée', 3200, 1, 450, 3650, '2026-12-22 10:00:00+01'::timestamptz
);
insert into order_items (order_id, product_id, color_id, name, size, color, qty, price, sort_order) values (
  'DS-1047', 'hoodie-noir', 'noir', '{"fr":"Hoodie oversize noir","en":"Black oversized hoodie","ar":"هودي واسع أسود"}'::jsonb, 'L', '{"fr":"Noir","en":"Black","ar":"أسود"}'::jsonb, 1, 3200, 0
);
insert into order_history (id, order_id, at, actor_id, actor_name, actor_role, action, extra) values (
  'evt-created-DS-1047', 'DS-1047', '2026-12-22 10:00:00+01'::timestamptz, 'shop', 'Boutique', 'shop', 'created', '{}'::jsonb
);
insert into orders (id, customer, phone, wilaya_code, wilaya, commune, delivery, note, status, subtotal, packages, delivery_price, total, created_at) values (
  'DS-1046', 'Meriem K.', '0770 45 67 12', '25', 'Constantine', 'Constantine', 'À domicile', '', 'Expédiée', 5300, 1, 650, 5950, '2026-12-21 10:00:00+01'::timestamptz
);
insert into order_items (order_id, product_id, color_id, name, size, color, qty, price, sort_order) values (
  'DS-1046', 'pull-rose', 'rose', '{"fr":"Pull maille rose","en":"Pink knit sweater","ar":"كنزة وردية محبوكة"}'::jsonb, 'S', '{"fr":"Rose","en":"Pink","ar":"وردي"}'::jsonb, 1, 2700, 0
);
insert into order_items (order_id, product_id, color_id, name, size, color, qty, price, sort_order) values (
  'DS-1046', 'pull-creme', 'creme', '{"fr":"Pull maille crème","en":"Cream knit sweater","ar":"كنزة كريمية محبوكة"}'::jsonb, 'M', '{"fr":"Crème","en":"Cream","ar":"كريمي"}'::jsonb, 1, 2600, 1
);
insert into order_history (id, order_id, at, actor_id, actor_name, actor_role, action, extra) values (
  'evt-created-DS-1046', 'DS-1046', '2026-12-21 10:00:00+01'::timestamptz, 'shop', 'Boutique', 'shop', 'created', '{}'::jsonb
);
insert into orders (id, customer, phone, wilaya_code, wilaya, commune, delivery, note, status, subtotal, packages, delivery_price, total, created_at) values (
  'DS-1045', 'Lina H.', '0555 90 11 23', '19', 'Setif', 'Setif', 'À domicile', '', 'Livrée', 3500, 1, 650, 4150, '2026-12-19 10:00:00+01'::timestamptz
);
insert into order_items (order_id, product_id, color_id, name, size, color, qty, price, sort_order) values (
  'DS-1045', 'veste-zippee', 'beige', '{"fr":"Veste doudoune beige","en":"Beige puffer jacket","ar":"سترة منفوخة بيج"}'::jsonb, 'M', '{"fr":"Beige","en":"Beige","ar":"بيج"}'::jsonb, 1, 3500, 0
);
insert into order_history (id, order_id, at, actor_id, actor_name, actor_role, action, extra) values (
  'evt-created-DS-1045', 'DS-1045', '2026-12-19 10:00:00+01'::timestamptz, 'shop', 'Boutique', 'shop', 'created', '{}'::jsonb
);
insert into orders (id, customer, phone, wilaya_code, wilaya, commune, delivery, note, status, subtotal, packages, delivery_price, total, created_at) values (
  'DS-1044', 'Amel T.', '0540 33 21 09', '09', 'Blida', 'Blida', 'Au bureau', '', 'Livrée', 3400, 1, 450, 3850, '2026-12-18 10:00:00+01'::timestamptz
);
insert into order_items (order_id, product_id, color_id, name, size, color, qty, price, sort_order) values (
  'DS-1044', 'hoodie-creme', 'beige', '{"fr":"Hoodie beige","en":"Beige hoodie","ar":"هودي بيج"}'::jsonb, 'M', '{"fr":"Beige","en":"Beige","ar":"بيج"}'::jsonb, 1, 3400, 0
);
insert into order_history (id, order_id, at, actor_id, actor_name, actor_role, action, extra) values (
  'evt-created-DS-1044', 'DS-1044', '2026-12-18 10:00:00+01'::timestamptz, 'shop', 'Boutique', 'shop', 'created', '{}'::jsonb
);
insert into orders (id, customer, phone, wilaya_code, wilaya, commune, delivery, note, status, subtotal, packages, delivery_price, total, created_at) values (
  'DS-1043', 'Yasmine D.', '0662 18 44 70', '15', 'Tizi Ouzou', 'Tizi-Ouzou', 'À domicile', '', 'Livrée', 5800, 1, 650, 5800, '2026-12-17 10:00:00+01'::timestamptz
);
insert into order_items (order_id, product_id, color_id, name, size, color, qty, price, sort_order) values (
  'DS-1043', 'pull-imprime', 'rouge', '{"fr":"Pull maille rouge","en":"Red knit sweater","ar":"كنزة حمراء محبوكة"}'::jsonb, 'L', '{"fr":"Rouge","en":"Red","ar":"أحمر"}'::jsonb, 2, 2900, 0
);
insert into order_history (id, order_id, at, actor_id, actor_name, actor_role, action, extra) values (
  'evt-created-DS-1043', 'DS-1043', '2026-12-17 10:00:00+01'::timestamptz, 'shop', 'Boutique', 'shop', 'created', '{}'::jsonb
);
insert into orders (id, customer, phone, wilaya_code, wilaya, commune, delivery, note, status, subtotal, packages, delivery_price, total, created_at) values (
  'DS-1042', 'Imane R.', '0771 09 55 31', '23', 'Annaba', 'Annaba', 'À domicile', '', 'Annulée', 2900, 1, 650, 3550, '2026-12-16 10:00:00+01'::timestamptz
);
insert into order_items (order_id, product_id, color_id, name, size, color, qty, price, sort_order) values (
  'DS-1042', 'pull-oversize', 'bleu', '{"fr":"Pull oversize bleu ciel","en":"Sky-blue oversized sweater","ar":"كنزة واسعة أزرق سماوي"}'::jsonb, 'S', '{"fr":"Bleu ciel","en":"Sky blue","ar":"أزرق سماوي"}'::jsonb, 1, 2900, 0
);
insert into order_history (id, order_id, at, actor_id, actor_name, actor_role, action, extra) values (
  'evt-created-DS-1042', 'DS-1042', '2026-12-16 10:00:00+01'::timestamptz, 'shop', 'Boutique', 'shop', 'created', '{}'::jsonb
);
insert into orders (id, customer, phone, wilaya_code, wilaya, commune, delivery, note, status, subtotal, packages, delivery_price, total, created_at) values (
  'DS-1041', 'Sara M.', '0558 76 12 04', '16', 'Alger', 'Bab Ezzouar', 'Au bureau', '', 'Livrée', 2700, 1, 450, 3150, '2026-12-15 10:00:00+01'::timestamptz
);
insert into order_items (order_id, product_id, color_id, name, size, color, qty, price, sort_order) values (
  'DS-1041', 'pull-rose', 'creme', '{"fr":"Pull maille rose","en":"Pink knit sweater","ar":"كنزة وردية محبوكة"}'::jsonb, 'M', '{"fr":"Crème","en":"Cream","ar":"كريمي"}'::jsonb, 1, 2700, 0
);
insert into order_history (id, order_id, at, actor_id, actor_name, actor_role, action, extra) values (
  'evt-created-DS-1041', 'DS-1041', '2026-12-15 10:00:00+01'::timestamptz, 'shop', 'Boutique', 'shop', 'created', '{}'::jsonb
);

