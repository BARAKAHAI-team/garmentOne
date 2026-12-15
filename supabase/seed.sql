-- =============================================================================
-- Garments One — Starter Catalog Seed Data (Idempotent)
-- Run after supabase/schema.sql in Supabase Dashboard -> SQL Editor
-- =============================================================================

insert into public.pattern_categories (slug, name, description, illustration, sort_order)
values
  ('mens', 'Men''s Wear', 'Formal shirts, trousers, kurta blocks and utility outerwear.', 'shirt', 1),
  ('womens', 'Women''s Wear', 'Kurtas, blouses, A-line dresses and pleated trouser blocks.', 'kurta', 2),
  ('kids', 'Kids & Babywear', 'Graded children’s tops, rompers and school uniform blocks.', 'kids', 3),
  ('innerwear', 'Innerwear & Activewear', 'Knit tees, track pants, vests and stretch activewear blocks.', 'activewear', 4)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  illustration = excluded.illustration,
  sort_order = excluded.sort_order;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('classic-mens-shirt-block', 'Basic Men''s Shirt Pattern Block', 'mens', 'Standard regular-fit woven shirt sloper with two-piece collar and cuff.', 'Production-ready woven shirt block drafted with balanced armhole depth, yoke, two-piece collar stand and barrel cuff. Prepared for Poplin, Oxford and Chambray shirting.', array['PDF', 'AI']::text[], true, 0, false, null, array['A0 plotter file and A4 tiled printable sheets', 'Front, back, yoke, sleeve, collar stand and cuff pieces', '1 cm seam allowance marked throughout with grainlines']::text[], '38, 40, 42, 44, 46 (chest in inches)', '1 cm standard seam allowance; 1.5 cm at hem.', 'Single-user commercial and sample-room license. Non-transferable.', 'shirt', '/images/cat-mens.jpg', array['/images/cat-mens.jpg', '/images/prod-shirt.jpg']::text[], true, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('apparel-measurement-size-chart-template', 'Apparel Measurement & Size Chart Template', 'mens', 'Editable Excel spec sheet with POM tolerances and grade rules.', 'Structured point-of-measurement (POM) workbook for woven tops, knit tees and bottomwear. Includes automatic size-jump formulas and tolerance columns for QC inspection.', array['XLSX']::text[], true, 0, false, null, array['POM spec sheets for shirts, kurtas, T-shirts and trousers', 'Pre-built size grade increment formulas', 'AQL inspection tolerance reference tab']::text[], 'XS to 3XL / 28 to 40', 'Finished garment measurement spec (after wash).', 'Single-user studio and factory license. Non-transferable.', 'shirt', '/images/cat-mens.jpg', array['/images/cat-mens.jpg']::text[], true, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('womens-straight-kurta-pattern-kit', 'Women''s Straight Kurta Pattern Kit', 'womens', 'Graded straight kurta block with bust dart, placket and side slit marks.', 'Clean straight-cut kurta pattern graded across six sizes with three neckline variations and sleeve length options. Tested on 110–140 GSM cotton cambric and viscose.', array['PDF', 'CDR', 'AI']::text[], false, 299, true, 240, array['Graded nested PDF (A0 & A4), CorelDRAW and Illustrator files', 'Round, notched and Mandarin collar neckline templates', 'Fabric consumption and cutting layout sheet']::text[], 'XS, S, M, L, XL, XXL (bust 32" to 42")', '1.25 cm side seam allowance; 2.5 cm hem turn.', 'Single-user boutique and garment production license. Non-transferable.', 'kurta', '/images/cat-womens.jpg', array['/images/cat-womens.jpg', '/images/prod-kurta.jpg']::text[], true, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('mens-pleated-chino-trouser-block', 'Men''s Single-Pleat Chino Trouser Block', 'mens', 'Mid-rise tailored chino with fly shield, slant pocket and waistband.', 'Accurate bottomwear block for 240–290 GSM cotton twill. Includes front and back rise balance, pocket bag, fly J-stitch guide and belt loops.', array['PDF', 'AI', 'CDR']::text[], false, 449, true, 280, array['Full-scale A0 nested pattern and separated size sheets', 'Pocket bag, fly facing, curtain waistband and loop pieces', 'Marker layout reference for 148 cm fabric width']::text[], '28, 30, 32, 34, 36, 38 (waist in inches)', '1 cm seam allowance; 3.5 cm blind-hem allowance.', 'Single-user workshop and factory license. Non-transferable.', 'trousers', '/images/cat-mens.jpg', array['/images/cat-mens.jpg']::text[], true, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('oversized-drop-shoulder-tee-block', 'Oversized Drop-Shoulder T-Shirt Block', 'innerwear', '220–240 GSM single jersey knit block with 1x1 rib neckband ratio.', 'Engineered for heavy combed cotton jersey with calibrated neckband stretch ratio (82%) and dropped shoulder slope to prevent collar gaping.', array['PDF', 'AI']::text[], false, 349, false, null, array['A0 and A4 tiled PDF plus layered AI vector pattern', 'Rib neckband cut formula and shrinkage allowance notes', 'Size spec sheet in Excel format']::text[], 'S, M, L, XL, XXL', '0.7 cm overlock allowance; 2 cm coverstitch hem.', 'Single-user commercial license. Non-transferable.', 'tshirt', '/images/cat-activewear.jpg', array['/images/cat-activewear.jpg', '/images/prod-tshirt.jpg']::text[], false, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('womens-a-line-tiered-dress-block', 'Women''s A-Line Tiered Dress Block', 'womens', 'Princess-seam bodice with gathered two-tier skirt and side-seam pocket.', 'Balanced bodice block drafted with bust ease and clean armhole curve, paired with calculated gather ratios for lightweight rayon, mulmul and linen.', array['PDF', 'CDR']::text[], false, 399, true, 260, array['Bodice front/back, sleeve, waist tie and tiered skirt panels', 'Gather notch markers and grainline indicators', 'Fabric consumption chart for 44" and 58" fabric widths']::text[], 'XS, S, M, L, XL, XXL', '1 cm all seams; 1.5 cm zipper centre back.', 'Single-user studio and production license. Non-transferable.', 'kurta', '/images/cat-womens.jpg', array['/images/cat-womens.jpg']::text[], false, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('kids-woven-polo-and-shorts-set', 'Kids Woven Camp Collar Shirt & Shorts', 'kids', 'Two-piece children’s summer co-ord graded for ages 2 to 10.', 'Easy-fit camp collar shirt and elasticated pull-on shorts built for cotton poplin, seersucker and double gauze. Graded cleanly across age brackets.', array['PDF', 'AI']::text[], false, 279, false, null, array['Shirt front, back, camp collar, sleeve and patch pocket', 'Elasticated shorts front, back and side pocket bag', 'Elastic cut length chart by age']::text[], '2Y, 4Y, 6Y, 8Y, 10Y', '1 cm standard seam allowance; 2.5 cm waistband casing.', 'Single-user commercial license. Non-transferable.', 'kids', '/images/cat-kids.jpg', array['/images/cat-kids.jpg']::text[], false, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('infant-kimono-romper-free-block', 'Infant Wrap Kimono Romper Block', 'kids', 'Snap-closure babywear romper for 160–180 GSM interlock cotton.', 'Soft-seam wrap romper avoiding overhead dressing. Includes binding strip widths and snap placement ticks for newborn through 18 months.', array['PDF']::text[], true, 0, false, null, array['A4 tiled and A0 single-sheet pattern', 'Binding and snap placement guide']::text[], '0-3M, 3-6M, 6-12M, 12-18M', '0.6 cm binding/overlock seam allowance.', 'Single-user license. Non-transferable.', 'kids', '/images/cat-kids.jpg', array['/images/cat-kids.jpg']::text[], false, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('mens-bandhgala-nehru-jacket-block', 'Men''s Structured Nehru Jacket Block', 'mens', 'Two-piece sleeve, welt chest pocket and stand collar waistcoat block.', 'Tailored sleeveless and full-sleeve festive outer block with canvas fusing lines, princess side panel and welted pocket templates.', array['PDF', 'CDR', 'AI']::text[], false, 549, false, null, array['Shell and lining pattern pieces separated by layer', 'Interlining/fusing templates for front and stand collar', 'Pocket welt and button spacing template']::text[], '36, 38, 40, 42, 44, 46', '1.25 cm side seams; 1 cm neck and armhole.', 'Single-user commercial tailoring license. Non-transferable.', 'shirt', '/images/cat-mens.jpg', array['/images/cat-mens.jpg']::text[], false, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('athletic-tapered-jogger-block', 'Tapered Fleece Jogger Pattern Block', 'innerwear', 'French terry / fleece jogger with gusset, rib cuff and zip pocket.', 'Engineered for 280–340 GSM loopknit French terry with gusseted crotch ease, curved back yoke and rib ankle cuffs.', array['PDF', 'AI']::text[], false, 379, false, null, array['Front leg, back leg, crotch gusset, waistband and cuff pieces', 'Pocket welt and drawcord eyelet mark sheet']::text[], 'S, M, L, XL, XXL', '0.8 cm 4-thread overlock seam allowance.', 'Single-user apparel production license. Non-transferable.', 'activewear', '/images/cat-activewear.jpg', array['/images/cat-activewear.jpg']::text[], false, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('womens-wide-leg-palazzo-trouser', 'Women''s High-Waist Wide-Leg Trouser', 'womens', 'Darted front waist, side zip and clean wide-leg drape.', 'Drafted for linen blends, tencel and suiting twills. Features contour waistband, double front waist darts and invisible side-zip markers.', array['PDF', 'CDR']::text[], false, 329, false, null, array['Front, back, contour waistband and pocket bag pieces', 'Length shortening/lengthening guide line']::text[], '26, 28, 30, 32, 34, 36', '1 cm standard; 3 cm trouser hem.', 'Single-user license. Non-transferable.', 'trousers', '/images/cat-mens.jpg', array['/images/cat-mens.jpg']::text[], false, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('fabric-costing-and-bom-workbook', 'Garment Costing & BOM Calculator Workbook', 'innerwear', 'Excel costing sheet covering fabric, trims, CM charges and overhead.', 'Factory-floor FOB and domestic costing template with fabric wastage formulas, trim consumption lines (thread, buttons, labels, polybag) and margin summary.', array['XLSX']::text[], true, 0, false, null, array['Woven & knit BOM breakdown sheet', 'Trim & packing cost worksheet', 'CMT and margin summary sheet']::text[], 'All garment categories', 'Spreadsheet template (.xlsx).', 'Single-user factory & merchandising license. Non-transferable.', 'tshirt', '/images/cat-activewear.jpg', array['/images/cat-activewear.jpg']::text[], false, 'approved')
on conflict (slug) do nothing;

with upserted_product as (
  insert into public.products (slug, name, category, category_label, short_description, description, fabric_details, fit_details, care_instructions, price_inr, illustration, image_url, gallery_urls, size_chart, featured, is_active)
  values ('classic-cotton-tshirt', 'Classic Combed Cotton T-Shirt', 'essentials', 'Essentials', '180 GSM bio-washed single jersey · Regular fit', 'Daily-wear crew-neck T-shirt knitted from 30s combed ring-spun cotton yarn. Pre-shrunk and enzyme-washed for low pilling and consistent neckline recovery.', '100% combed cotton, 180 GSM single jersey, 1x1 rib neckband.', 'Regular block with reinforced shoulder taping.', 'Machine wash cold, gentle cycle. Dry in shade.', 599, 'tshirt', '/images/prod-tshirt.jpg', array['/images/prod-tshirt.jpg', '/images/cat-activewear.jpg']::text[], '{"unit":"inches","note":"Finished garment measurements in inches. Tolerance +/- 0.5 inch.","rows":[{"size":"S","chest":"38","waist":"37","length":"27","shoulder":"17"},{"size":"M","chest":"40","waist":"39","length":"28","shoulder":"18"},{"size":"L","chest":"42","waist":"41","length":"29","shoulder":"19"},{"size":"XL","chest":"44","waist":"43","length":"30","shoulder":"20"},{"size":"XXL","chest":"46","waist":"45","length":"31","shoulder":"21"}]}'::jsonb, true, true)
  on conflict (slug) do update set slug = excluded.slug
  returning id
)
insert into public.product_variants (product_id, sku, size, color, color_token, stock)
select id, v.sku, v.size, v.color, v.color_token, v.stock
from upserted_product
cross join (values
  ('V-01-S-BLK', 'S', 'Black', 'ink', 14),
  ('V-01-M-BLK', 'M', 'Black', 'ink', 9),
  ('V-01-L-BLK', 'L', 'Black', 'ink', 3),
  ('V-01-XL-BLK', 'XL', 'Black', 'ink', 0),
  ('V-01-S-WHT', 'S', 'White', 'white', 12),
  ('V-01-M-WHT', 'M', 'White', 'white', 18),
  ('V-01-L-WHT', 'L', 'White', 'white', 7),
  ('V-01-M-OCH', 'M', 'Ochre', 'gold-deep', 2),
  ('V-01-L-OCH', 'L', 'Ochre', 'gold-deep', 8)
) as v(sku, size, color, color_token, stock)
on conflict (product_id, size, color) do nothing;

with upserted_product as (
  insert into public.products (slug, name, category, category_label, short_description, description, fabric_details, fit_details, care_instructions, price_inr, illustration, image_url, gallery_urls, size_chart, featured, is_active)
  values ('mens-oxford-casual-shirt', 'Men''s Oxford Woven Shirt', 'mens', 'Men''s Wear', '145 GSM yarn-dyed Oxford cotton · Full sleeve', 'Full-sleeve button-down woven shirt cut from 40s double-ply Oxford cotton. Finished with a structured two-piece collar, split back yoke and locker loop.', '100% cotton Oxford weave, 145 GSM, mother-of-pearl finish buttons.', 'Tailored regular fit with back box pleat.', 'Cold machine wash; warm iron while slightly damp.', 1199, 'shirt', '/images/prod-shirt.jpg', array['/images/prod-shirt.jpg', '/images/cat-mens.jpg']::text[], '{"unit":"inches","note":"Measured flat across chest 1 inch below armhole. Pre-washed cotton.","rows":[{"size":"S","chest":"40","waist":"38","length":"28.5","shoulder":"17.5"},{"size":"M","chest":"42","waist":"40","length":"29.5","shoulder":"18.2"},{"size":"L","chest":"44","waist":"42","length":"30.5","shoulder":"19"},{"size":"XL","chest":"46","waist":"44","length":"31.5","shoulder":"19.8"},{"size":"XXL","chest":"48","waist":"46","length":"32","shoulder":"20.5"}]}'::jsonb, true, true)
  on conflict (slug) do update set slug = excluded.slug
  returning id
)
insert into public.product_variants (product_id, sku, size, color, color_token, stock)
select id, v.sku, v.size, v.color, v.color_token, v.stock
from upserted_product
cross join (values
  ('V-02-M-WHT', 'M', 'White', 'white', 11),
  ('V-02-L-WHT', 'L', 'White', 'white', 6),
  ('V-02-XL-WHT', 'XL', 'White', 'white', 3),
  ('V-02-M-CHR', 'M', 'Charcoal', 'on-dark-line', 8),
  ('V-02-L-CHR', 'L', 'Charcoal', 'on-dark-line', 0),
  ('V-02-M-ECR', 'M', 'Ecru', 'placeholder', 10),
  ('V-02-L-ECR', 'L', 'Ecru', 'placeholder', 5)
) as v(sku, size, color, color_token, stock)
on conflict (product_id, size, color) do nothing;

with upserted_product as (
  insert into public.products (slug, name, category, category_label, short_description, description, fabric_details, fit_details, care_instructions, price_inr, illustration, image_url, gallery_urls, size_chart, featured, is_active)
  values ('womens-everyday-cotton-kurta', 'Women''s Everyday Cambric Kurta', 'womens', 'Women''s Wear', '120 GSM 60x60 cotton cambric · Straight cut', 'Breathable straight-cut kurta tailored in 60s cotton cambric with clean French side seams, deep in-seam pockets and a notched Mandarin neckline.', '100% cotton 60x60 cambric, 120 GSM, pre-shrunk.', 'Straight silhouette, calf length with 12-inch side slits.', 'Hand or gentle machine wash separately in cold water.', 899, 'kurta', '/images/prod-kurta.jpg', array['/images/prod-kurta.jpg', '/images/cat-womens.jpg']::text[], '{"unit":"inches","note":"Garment chest measurement; pick 2 to 3 inches above body bust.","rows":[{"size":"S","chest":"36","waist":"34","length":"43","shoulder":"14.5"},{"size":"M","chest":"38","waist":"36","length":"44","shoulder":"15"},{"size":"L","chest":"40","waist":"38","length":"44.5","shoulder":"15.5"},{"size":"XL","chest":"42","waist":"40","length":"45","shoulder":"16"},{"size":"XXL","chest":"44","waist":"42","length":"45.5","shoulder":"16.5"}]}'::jsonb, true, true)
  on conflict (slug) do update set slug = excluded.slug
  returning id
)
insert into public.product_variants (product_id, sku, size, color, color_token, stock)
select id, v.sku, v.size, v.color, v.color_token, v.stock
from upserted_product
cross join (values
  ('V-03-S-OCH', 'S', 'Ochre', 'gold-deep', 7),
  ('V-03-M-OCH', 'M', 'Ochre', 'gold-deep', 12),
  ('V-03-L-OCH', 'L', 'Ochre', 'gold-deep', 2),
  ('V-03-M-MAR', 'M', 'Maroon', 'error', 9),
  ('V-03-L-MAR', 'L', 'Maroon', 'error', 6),
  ('V-03-XL-MAR', 'XL', 'Maroon', 'error', 0)
) as v(sku, size, color, color_token, stock)
on conflict (product_id, size, color) do nothing;

with upserted_product as (
  insert into public.products (slug, name, category, category_label, short_description, description, fabric_details, fit_details, care_instructions, price_inr, illustration, image_url, gallery_urls, size_chart, featured, is_active)
  values ('heavyweight-240gsm-tee', 'Heavyweight 240 GSM Jersey Tee', 'essentials', 'Essentials', '240 GSM compact cotton · Boxy drop-shoulder', 'Thick, structured knit tee built for screen printing, embroidery and standalone wear. Features a dense 2.2 cm rib collar that holds shape after repeated washes.', '100% compact combed cotton, 240 GSM.', 'Relaxed boxy fit with slightly dropped shoulder.', 'Wash inside out at 30°C. Do not tumble dry.', 749, 'tshirt', '/images/prod-tshirt.jpg', array['/images/prod-tshirt.jpg']::text[], '{"unit":"inches","note":"Finished garment measurements in inches. Tolerance +/- 0.5 inch.","rows":[{"size":"S","chest":"38","waist":"37","length":"27","shoulder":"17"},{"size":"M","chest":"40","waist":"39","length":"28","shoulder":"18"},{"size":"L","chest":"42","waist":"41","length":"29","shoulder":"19"},{"size":"XL","chest":"44","waist":"43","length":"30","shoulder":"20"},{"size":"XXL","chest":"46","waist":"45","length":"31","shoulder":"21"}]}'::jsonb, false, true)
  on conflict (slug) do update set slug = excluded.slug
  returning id
)
insert into public.product_variants (product_id, sku, size, color, color_token, stock)
select id, v.sku, v.size, v.color, v.color_token, v.stock
from upserted_product
cross join (values
  ('V-04-M-BLK', 'M', 'Black', 'ink', 15),
  ('V-04-L-BLK', 'L', 'Black', 'ink', 11),
  ('V-04-XL-BLK', 'XL', 'Black', 'ink', 3),
  ('V-04-M-ECR', 'M', 'Ecru', 'placeholder', 8),
  ('V-04-L-ECR', 'L', 'Ecru', 'placeholder', 4)
) as v(sku, size, color, color_token, stock)
on conflict (product_id, size, color) do nothing;

with upserted_product as (
  insert into public.products (slug, name, category, category_label, short_description, description, fabric_details, fit_details, care_instructions, price_inr, illustration, image_url, gallery_urls, size_chart, featured, is_active)
  values ('mens-twill-chino-trousers', 'Men''s Cotton Twill Chinos', 'mens', 'Men''s Wear', '265 GSM stretch twill · Tapered regular fit', 'Clean-front work and everyday trousers woven with 2% elastane for knee recovery. Bound internal waistband curtain, YKK brass zip and bartacked pockets.', '98% cotton, 2% elastane 3/1 twill, 265 GSM.', 'Mid-rise with a moderate taper from knee to hem.', 'Machine wash cold; line dry.', 1499, 'trousers', '/images/cat-mens.jpg', array['/images/cat-mens.jpg']::text[], '{"unit":"inches","note":"Actual waistband measurement with 1 inch ease. Standard 31 inch inseam.","rows":[{"size":"30","chest":"31","waist":"30.5","length":"40.5"},{"size":"32","chest":"33","waist":"32.5","length":"41"},{"size":"34","chest":"35","waist":"34.5","length":"41.5"},{"size":"36","chest":"37","waist":"36.5","length":"42"}]}'::jsonb, false, true)
  on conflict (slug) do update set slug = excluded.slug
  returning id
)
insert into public.product_variants (product_id, sku, size, color, color_token, stock)
select id, v.sku, v.size, v.color, v.color_token, v.stock
from upserted_product
cross join (values
  ('V-05-30-KHK', '30', 'Khaki', 'gold-text', 6),
  ('V-05-32-KHK', '32', 'Khaki', 'gold-text', 10),
  ('V-05-34-KHK', '34', 'Khaki', 'gold-text', 2),
  ('V-05-32-BLK', '32', 'Black', 'ink', 8),
  ('V-05-34-BLK', '34', 'Black', 'ink', 0)
) as v(sku, size, color, color_token, stock)
on conflict (product_id, size, color) do nothing;

with upserted_product as (
  insert into public.products (slug, name, category, category_label, short_description, description, fabric_details, fit_details, care_instructions, price_inr, illustration, image_url, gallery_urls, size_chart, featured, is_active)
  values ('studio-twill-work-apron', 'Pattern Maker & Tailor Work Apron', 'workwear', 'Studio Workwear', '310 GSM cotton canvas · Cross-back straps', 'Heavy canvas studio apron designed for cutting tables and sample rooms. Cross-back webbing relieves neck strain and holds shears, chalk, notchers and measuring tape.', '100% cotton duck canvas, 310 GSM, brass rivets.', 'Free size adjustable strap fit.', 'Spot clean or cold wash; air dry.', 699, 'shirt', '/images/cat-mens.jpg', array['/images/cat-mens.jpg']::text[], '{"unit":"inches","note":"Measured flat across chest 1 inch below armhole. Pre-washed cotton.","rows":[{"size":"S","chest":"40","waist":"38","length":"28.5","shoulder":"17.5"},{"size":"M","chest":"42","waist":"40","length":"29.5","shoulder":"18.2"},{"size":"L","chest":"44","waist":"42","length":"30.5","shoulder":"19"},{"size":"XL","chest":"46","waist":"44","length":"31.5","shoulder":"19.8"},{"size":"XXL","chest":"48","waist":"46","length":"32","shoulder":"20.5"}]}'::jsonb, false, true)
  on conflict (slug) do update set slug = excluded.slug
  returning id
)
insert into public.product_variants (product_id, sku, size, color, color_token, stock)
select id, v.sku, v.size, v.color, v.color_token, v.stock
from upserted_product
cross join (values
  ('V-06-M-CHR', 'M', 'Charcoal', 'on-dark-line', 12),
  ('V-06-L-CHR', 'L', 'Charcoal', 'on-dark-line', 9),
  ('V-06-M-KHK', 'M', 'Khaki', 'gold-text', 3)
) as v(sku, size, color, color_token, stock)
on conflict (product_id, size, color) do nothing;

with upserted_product as (
  insert into public.products (slug, name, category, category_label, short_description, description, fabric_details, fit_details, care_instructions, price_inr, illustration, image_url, gallery_urls, size_chart, featured, is_active)
  values ('womens-linen-blend-tunic-shirt', 'Women''s Cotton-Linen Tunic Shirt', 'womens', 'Women''s Wear', '135 GSM 55% linen 45% cotton · Relaxed fit', 'Longline button-front tunic woven in breathable cotton-linen slub yarn with roll-tab sleeves and curved side hems.', '55% linen, 45% combed cotton, 135 GSM.', 'Relaxed fit; hip-covering back hem.', 'Gentle cold wash; steam or medium iron.', 1349, 'kurta', '/images/prod-kurta.jpg', array['/images/prod-kurta.jpg', '/images/cat-womens.jpg']::text[], '{"unit":"inches","note":"Garment chest measurement; pick 2 to 3 inches above body bust.","rows":[{"size":"S","chest":"36","waist":"34","length":"43","shoulder":"14.5"},{"size":"M","chest":"38","waist":"36","length":"44","shoulder":"15"},{"size":"L","chest":"40","waist":"38","length":"44.5","shoulder":"15.5"},{"size":"XL","chest":"42","waist":"40","length":"45","shoulder":"16"},{"size":"XXL","chest":"44","waist":"42","length":"45.5","shoulder":"16.5"}]}'::jsonb, false, true)
  on conflict (slug) do update set slug = excluded.slug
  returning id
)
insert into public.product_variants (product_id, sku, size, color, color_token, stock)
select id, v.sku, v.size, v.color, v.color_token, v.stock
from upserted_product
cross join (values
  ('V-07-S-ECR', 'S', 'Ecru', 'placeholder', 5),
  ('V-07-M-ECR', 'M', 'Ecru', 'placeholder', 8),
  ('V-07-L-ECR', 'L', 'Ecru', 'placeholder', 3),
  ('V-07-M-WHT', 'M', 'White', 'white', 6)
) as v(sku, size, color, color_token, stock)
on conflict (product_id, size, color) do nothing;

with upserted_product as (
  insert into public.products (slug, name, category, category_label, short_description, description, fabric_details, fit_details, care_instructions, price_inr, illustration, image_url, gallery_urls, size_chart, featured, is_active)
  values ('french-terry-studio-track-pants', '300 GSM French Terry Track Pants', 'essentials', 'Essentials', '300 GSM loopknit cotton · Tapered leg', 'Unbrushed 300 GSM French terry track pants with flatlock seam construction, deep zip-secure side pockets and woven cotton drawcord.', '100% cotton loopknit French terry, 300 GSM.', 'Tapered athletic cut with gusset ease.', 'Machine wash cold; dry flat.', 999, 'activewear', '/images/cat-activewear.jpg', array['/images/cat-activewear.jpg']::text[], '{"unit":"inches","note":"Actual waistband measurement with 1 inch ease. Standard 31 inch inseam.","rows":[{"size":"30","chest":"31","waist":"30.5","length":"40.5"},{"size":"32","chest":"33","waist":"32.5","length":"41"},{"size":"34","chest":"35","waist":"34.5","length":"41.5"},{"size":"36","chest":"37","waist":"36.5","length":"42"}]}'::jsonb, false, true)
  on conflict (slug) do update set slug = excluded.slug
  returning id
)
insert into public.product_variants (product_id, sku, size, color, color_token, stock)
select id, v.sku, v.size, v.color, v.color_token, v.stock
from upserted_product
cross join (values
  ('V-08-30-BLK', '30', 'Black', 'ink', 4),
  ('V-08-32-BLK', '32', 'Black', 'ink', 9),
  ('V-08-34-CHR', '34', 'Charcoal', 'on-dark-line', 2)
) as v(sku, size, color, color_token, stock)
on conflict (product_id, size, color) do nothing;

with upserted_product as (
  insert into public.products (slug, name, category, category_label, short_description, description, fabric_details, fit_details, care_instructions, price_inr, illustration, image_url, gallery_urls, size_chart, featured, is_active)
  values ('heavy-canvas-chore-jacket', 'Cotton Drill Studio Chore Jacket', 'workwear', 'Studio Workwear', '320 GSM cotton drill · Three utility pockets', 'Boxy three-pocket utility jacket sewn with triple-needle felled seams and horn-style buttons. Currently awaiting next dye-lot restock.', '100% cotton drill weave, 320 GSM.', 'Relaxed workwear cut; layer-friendly armhole.', 'Cold wash separately.', 1899, 'shirt', '/images/cat-mens.jpg', array['/images/cat-mens.jpg']::text[], '{"unit":"inches","note":"Measured flat across chest 1 inch below armhole. Pre-washed cotton.","rows":[{"size":"S","chest":"40","waist":"38","length":"28.5","shoulder":"17.5"},{"size":"M","chest":"42","waist":"40","length":"29.5","shoulder":"18.2"},{"size":"L","chest":"44","waist":"42","length":"30.5","shoulder":"19"},{"size":"XL","chest":"46","waist":"44","length":"31.5","shoulder":"19.8"},{"size":"XXL","chest":"48","waist":"46","length":"32","shoulder":"20.5"}]}'::jsonb, false, true)
  on conflict (slug) do update set slug = excluded.slug
  returning id
)
insert into public.product_variants (product_id, sku, size, color, color_token, stock)
select id, v.sku, v.size, v.color, v.color_token, v.stock
from upserted_product
cross join (values
  ('V-09-M-KHK', 'M', 'Khaki', 'gold-text', 0),
  ('V-09-L-KHK', 'L', 'Khaki', 'gold-text', 0),
  ('V-09-M-CHR', 'M', 'Charcoal', 'on-dark-line', 0)
) as v(sku, size, color, color_token, stock)
on conflict (product_id, size, color) do nothing;

insert into public.posts (slug, title, excerpt, category, author, read_time_minutes, illustration, image_url, body, featured, published, published_at)
values ('cotton-yarn-rate-watch-december-2026', 'Cotton and Yarn Market Watch: Mid-Quarter Costing Notes', '30s combed hosiery yarn edged up ₹2/kg in Tirupur this week while wider-width shirting greige held steady.', 'Market Watch', 'Raghavendra Nair', 4, 'tshirt', '/images/cat-activewear.jpg', '[{"type":"paragraph","text":"Spinning mills across Tamil Nadu and Gujarat held firm on combed counts this week as export knitting orders picked up ahead of spring sampling. Shankar-6 raw cotton traded around ₹56,400 per candy, keeping 30s combed hosiery yarn near ₹274/kg ex-mill."},{"type":"heading","text":"What this means for garment costing"},{"type":"paragraph","text":"For a standard 180 GSM crew-neck T-shirt consuming 0.28 kg of finished knitted fabric, a ₹4/kg swing in dyed RFD jersey alters garment fabric cost by roughly ₹1.15 per piece before cutting wastage. Larger shifts are coming from reactive dyeing charges rather than grey yarn."},{"type":"list","items":["Lock yarn rates for 45-day production windows on repeat essentials.","Add 6% to 8% wastage buffer on tubular single jersey when cutting mixed size ratios.","Confirm shrinkage percentage on sample yardage before cutting bulk rolls."]},{"type":"quote","text":"A one-percent improvement in marker efficiency saves more margin on a 2,000-piece run than negotiating ₹2 off yarn.","attribution":"Sourcing desk note, Tirupur"}]'::jsonb, true, true, '2026-12-10T09:00:00Z')
on conflict (slug) do nothing;

insert into public.posts (slug, title, excerpt, category, author, read_time_minutes, illustration, image_url, body, featured, published, published_at)
values ('why-accurate-patterns-cut-fabric-waste', 'Why Accurate Master Patterns Cut Production Wastage', 'Small drafting errors at the armhole or side seam multiply across a 500-piece lay and inflate alteration rework.', 'Pattern Room', 'Meenakshi Deshmukh', 5, 'shirt', '/images/cat-mens.jpg', '[{"type":"paragraph","text":"When a sample shirt fits well on the mannequin, teams often rush straight to grading without verifying seam-line lengths and notch alignment. On the cutting table, mismatched notches force operators to ease fabric unevenly, causing puckered armholes and twisted side seams."},{"type":"heading","text":"Three checks before releasing a marker"},{"type":"list","items":["Walk every curved seam (sleeve cap to armhole, collar stand to neck drop) after grading all sizes.","Standardise seam allowances across the entire tech pack so folder attachments stay calibrated.","Include explicit grainline arrows and shrink allowance notes on every pattern piece."]},{"type":"paragraph","text":"Correcting a pattern block during the first proto saves hours of line balancing later and keeps end-bit wastage under 4% on narrow-width fabrics."}]'::jsonb, false, true, '2026-12-06T09:00:00Z')
on conflict (slug) do nothing;

insert into public.posts (slug, title, excerpt, category, author, read_time_minutes, illustration, image_url, body, featured, published, published_at)
values ('marker-efficiency-44-vs-58-inch-width', '44-Inch vs 58-Inch Fabric Width: Planning Your Lay', 'Comparing consumption per shirt and end-bit loss across powerloom and auto-loom shirting widths.', 'Production', 'Farhan Siddiqui', 4, 'shirt', '/images/cat-mens.jpg', '[{"type":"paragraph","text":"Domestic weavers frequently offer 44-inch (112 cm) cambric and poplin alongside 58-inch (148 cm) wider-width mill fabric. While the per-meter price of 44-inch cloth looks lower, piece placement inside the marker often tilts the true cost per garment."},{"type":"heading","text":"Comparing a regular-fit full-sleeve shirt"},{"type":"paragraph","text":"On a 44-inch width, large and extra-large shirt panels leave awkward selvedge strips too narrow for yokes or cuffs, pushing consumption to 2.25–2.40 meters per piece. On a 58-inch width with a 4-size nested marker, average consumption drops toward 1.65–1.75 meters."},{"type":"paragraph","text":"Always run a miniature or CAD marker test using your exact size ratio (for example S:M:L:XL = 1:2:2:1) before buying greige yardage."}]'::jsonb, false, true, '2026-12-02T09:00:00Z')
on conflict (slug) do nothing;

insert into public.posts (slug, title, excerpt, category, author, read_time_minutes, illustration, image_url, body, featured, published, published_at)
values ('gsm-tolerance-and-shrinkage-testing', 'Testing GSM Tolerance and Wash Shrinkage Before Bulk Cutting', 'A practical floor checklist for testing fabric rolls as soon as they reach your godown.', 'Production', 'Ananya Kulkarni', 4, 'activewear', '/images/cat-activewear.jpg', '[{"type":"paragraph","text":"Incoming fabric rolls routinely vary by +/- 5% in GSM and up to 4% in length or width shrinkage. Cutting bulk garments before a simple wash-and-dry test is one of the fastest ways to miss buyer size tolerances."},{"type":"list","items":["Cut three 50 cm x 50 cm squares across the left, centre and right of a roll.","Mark a 35 cm x 35 cm reference box along warp and weft directions.","Wash and dry using the garment care label instructions, then re-measure."]},{"type":"paragraph","text":"Feed the observed warp and weft shrinkage directly into your pattern block before printing the bulk marker."}]'::jsonb, false, true, '2026-11-27T09:00:00Z')
on conflict (slug) do nothing;

insert into public.posts (slug, title, excerpt, category, author, read_time_minutes, illustration, image_url, body, featured, published, published_at)
values ('tech-pack-checklist-for-small-brands', 'What Every Sample Room Needs in a Tech Pack', 'Clear BOM tables, stitch-per-inch callouts and POM diagrams prevent costly back-and-forth with factories.', 'Pattern Room', 'Meenakshi Deshmukh', 5, 'kurta', '/images/cat-womens.jpg', '[{"type":"paragraph","text":"Independent labels often send inspiration photos without construction details. Sample masters then guess stitch density, interlining weight and pocket placement, leading to three or four unnecessary proto rounds."},{"type":"heading","text":"Minimum viable tech pack pages"},{"type":"list","items":["Flat front and back technical sketch with callout arrows.","Bill of materials listing fabric, GSM, thread ticket, buttons, fusing and labels.","Graded measurement sheet with clear point-of-measurement diagrams.","Packing and folding instruction sheet."]}]'::jsonb, false, true, '2026-11-21T09:00:00Z')
on conflict (slug) do nothing;

insert into public.posts (slug, title, excerpt, category, author, read_time_minutes, illustration, image_url, body, featured, published, published_at)
values ('sourcing-cotton-cambric-and-poplin-india', 'Sourcing Notes: 60x60 Cambric vs 40s Poplin for Summer Lines', 'Understanding yarn count, reed-pick density and finishing differences across Indian weaving clusters.', 'Sourcing', 'Raghavendra Nair', 4, 'kurta', '/images/cat-womens.jpg', '[{"type":"paragraph","text":"Both 60x60 cambric and 40s poplin are staples of summer apparel, yet they behave differently on the sewing floor. Cambric uses finer 60s warp and weft yarns for a lighter, softer drape suited to women’s kurtas and tops. Poplin carries heavier warp density, yielding crispness for structured shirts."},{"type":"paragraph","text":"When comparing mill quotes, always verify reed and pick counts (such as 92x88 for cambric or 132x72 for poplin) alongside whether the base cloth is carded or combed."}]'::jsonb, false, true, '2026-11-15T09:00:00Z')
on conflict (slug) do nothing;
