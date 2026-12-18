-- =============================================================================
-- Garments One — Starter Catalog Seed Data (Idempotent)
-- Run after supabase/schema.sql in Supabase Dashboard -> SQL Editor
-- =============================================================================

insert into public.pattern_categories (slug, name, description, illustration, sort_order)
values
  ('mens', 'Men''s wear', 'Formal shirts, trousers, kurta blocks and utility outerwear.', 'shirt', 1),
  ('womens', 'Women''s wear', 'Kurtas, blouses, A-line dresses and pleated trouser blocks.', 'kurta', 2),
  ('kids', 'Kids and babywear', 'Graded children’s tops, rompers and school uniform blocks.', 'kids', 3),
  ('innerwear', 'Innerwear and activewear', 'Knit tees, track pants, vests and stretch activewear blocks.', 'activewear', 4)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  illustration = excluded.illustration,
  sort_order = excluded.sort_order;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('classic-mens-shirt-block', 'Basic Men''s Shirt Pattern Block', 'mens', 'Standard regular-fit woven shirt sloper with two-piece collar and cuff.', 'Production-ready woven shirt block drafted with balanced armhole depth, yoke, two-piece collar stand and barrel cuff. Prepared for Poplin, Oxford and Chambray shirting.', array['PDF', 'AI']::text[], true, 0, false, null, array['A0 plotter file and A4 tiled printable sheets', 'Front, back, yoke, sleeve, collar stand and cuff pieces', '1 cm seam allowance marked throughout with grainlines']::text[], '38, 40, 42, 44, 46 (chest in inches)', '1 cm standard seam allowance; 1.5 cm at hem.', 'Single-user commercial and sample-room license. Non-transferable.', 'shirt', null, '{}'::text[], true, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('apparel-measurement-size-chart-template', 'Apparel Measurement & Size Chart Template', 'mens', 'Editable Excel spec sheet with POM tolerances and grade rules.', 'Structured point-of-measurement (POM) workbook for woven tops, knit tees and bottomwear. Includes automatic size-jump formulas and tolerance columns for QC inspection.', array['XLSX']::text[], true, 0, false, null, array['POM spec sheets for shirts, kurtas, T-shirts and trousers', 'Pre-built size grade increment formulas', 'AQL inspection tolerance reference tab']::text[], 'XS to 3XL / 28 to 40', 'Finished garment measurement spec (after wash).', 'Single-user studio and factory license. Non-transferable.', 'shirt', null, '{}'::text[], true, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('womens-straight-kurta-pattern-kit', 'Women''s Straight Kurta Pattern Kit', 'womens', 'Graded straight kurta block with bust dart, placket and side slit marks.', 'Clean straight-cut kurta pattern graded across six sizes with three neckline variations and sleeve length options. Tested on 110–140 GSM cotton cambric and viscose.', array['PDF', 'CDR', 'AI']::text[], false, 299, true, 240, array['Graded nested PDF (A0 & A4), CorelDRAW and Illustrator files', 'Round, notched and Mandarin collar neckline templates', 'Fabric consumption and cutting layout sheet']::text[], 'XS, S, M, L, XL, XXL (bust 32" to 42")', '1.25 cm side seam allowance; 2.5 cm hem turn.', 'Single-user boutique and garment production license. Non-transferable.', 'kurta', null, '{}'::text[], true, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('mens-pleated-chino-trouser-block', 'Men''s Single-Pleat Chino Trouser Block', 'mens', 'Mid-rise tailored chino with fly shield, slant pocket and waistband.', 'Accurate bottomwear block for 240–290 GSM cotton twill. Includes front and back rise balance, pocket bag, fly J-stitch guide and belt loops.', array['PDF', 'AI', 'CDR']::text[], false, 449, true, 280, array['Full-scale A0 nested pattern and separated size sheets', 'Pocket bag, fly facing, curtain waistband and loop pieces', 'Marker layout reference for 148 cm fabric width']::text[], '28, 30, 32, 34, 36, 38 (waist in inches)', '1 cm seam allowance; 3.5 cm blind-hem allowance.', 'Single-user workshop and factory license. Non-transferable.', 'trousers', null, '{}'::text[], true, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('oversized-drop-shoulder-tee-block', 'Oversized Drop-Shoulder T-Shirt Block', 'innerwear', '220–240 GSM single jersey knit block with 1x1 rib neckband ratio.', 'Engineered for heavy combed cotton jersey with calibrated neckband stretch ratio (82%) and dropped shoulder slope to prevent collar gaping.', array['PDF', 'AI']::text[], false, 349, false, null, array['A0 and A4 tiled PDF plus layered AI vector pattern', 'Rib neckband cut formula and shrinkage allowance notes', 'Size spec sheet in Excel format']::text[], 'S, M, L, XL, XXL', '0.7 cm overlock allowance; 2 cm coverstitch hem.', 'Single-user commercial license. Non-transferable.', 'tshirt', null, '{}'::text[], false, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('womens-a-line-tiered-dress-block', 'Women''s A-Line Tiered Dress Block', 'womens', 'Princess-seam bodice with gathered two-tier skirt and side-seam pocket.', 'Balanced bodice block drafted with bust ease and clean armhole curve, paired with calculated gather ratios for lightweight rayon, mulmul and linen.', array['PDF', 'CDR']::text[], false, 399, true, 260, array['Bodice front/back, sleeve, waist tie and tiered skirt panels', 'Gather notch markers and grainline indicators', 'Fabric consumption chart for 44" and 58" fabric widths']::text[], 'XS, S, M, L, XL, XXL', '1 cm all seams; 1.5 cm zipper centre back.', 'Single-user studio and production license. Non-transferable.', 'kurta', null, '{}'::text[], false, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('kids-woven-polo-and-shorts-set', 'Kids Woven Camp Collar Shirt & Shorts', 'kids', 'Two-piece children’s summer co-ord graded for ages 2 to 10.', 'Easy-fit camp collar shirt and elasticated pull-on shorts built for cotton poplin, seersucker and double gauze. Graded cleanly across age brackets.', array['PDF', 'AI']::text[], false, 279, false, null, array['Shirt front, back, camp collar, sleeve and patch pocket', 'Elasticated shorts front, back and side pocket bag', 'Elastic cut length chart by age']::text[], '2Y, 4Y, 6Y, 8Y, 10Y', '1 cm standard seam allowance; 2.5 cm waistband casing.', 'Single-user commercial license. Non-transferable.', 'kids', null, '{}'::text[], false, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('infant-kimono-romper-free-block', 'Infant Wrap Kimono Romper Block', 'kids', 'Snap-closure babywear romper for 160–180 GSM interlock cotton.', 'Soft-seam wrap romper avoiding overhead dressing. Includes binding strip widths and snap placement ticks for newborn through 18 months.', array['PDF']::text[], true, 0, false, null, array['A4 tiled and A0 single-sheet pattern', 'Binding and snap placement guide']::text[], '0-3M, 3-6M, 6-12M, 12-18M', '0.6 cm binding/overlock seam allowance.', 'Single-user license. Non-transferable.', 'kids', null, '{}'::text[], false, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('mens-bandhgala-nehru-jacket-block', 'Men''s Structured Nehru Jacket Block', 'mens', 'Two-piece sleeve, welt chest pocket and stand collar waistcoat block.', 'Tailored sleeveless and full-sleeve festive outer block with canvas fusing lines, princess side panel and welted pocket templates.', array['PDF', 'CDR', 'AI']::text[], false, 549, false, null, array['Shell and lining pattern pieces separated by layer', 'Interlining/fusing templates for front and stand collar', 'Pocket welt and button spacing template']::text[], '36, 38, 40, 42, 44, 46', '1.25 cm side seams; 1 cm neck and armhole.', 'Single-user commercial tailoring license. Non-transferable.', 'shirt', null, '{}'::text[], false, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('athletic-tapered-jogger-block', 'Tapered Fleece Jogger Pattern Block', 'innerwear', 'French terry / fleece jogger with gusset, rib cuff and zip pocket.', 'Engineered for 280–340 GSM loopknit French terry with gusseted crotch ease, curved back yoke and rib ankle cuffs.', array['PDF', 'AI']::text[], false, 379, false, null, array['Front leg, back leg, crotch gusset, waistband and cuff pieces', 'Pocket welt and drawcord eyelet mark sheet']::text[], 'S, M, L, XL, XXL', '0.8 cm 4-thread overlock seam allowance.', 'Single-user apparel production license. Non-transferable.', 'activewear', null, '{}'::text[], false, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('womens-wide-leg-palazzo-trouser', 'Women''s High-Waist Wide-Leg Trouser', 'womens', 'Darted front waist, side zip and clean wide-leg drape.', 'Drafted for linen blends, tencel and suiting twills. Features contour waistband, double front waist darts and invisible side-zip markers.', array['PDF', 'CDR']::text[], false, 329, false, null, array['Front, back, contour waistband and pocket bag pieces', 'Length shortening/lengthening guide line']::text[], '26, 28, 30, 32, 34, 36', '1 cm standard; 3 cm trouser hem.', 'Single-user license. Non-transferable.', 'trousers', null, '{}'::text[], false, 'approved')
on conflict (slug) do nothing;

insert into public.patterns (slug, title, category_slug, short_description, description, formats, is_free, price_inr, has_print_option, print_price_inr, included_items, sizes_covered, seam_allowance_note, license_terms, illustration, image_url, gallery_urls, featured, status)
values ('fabric-costing-and-bom-workbook', 'Garment Costing & BOM Calculator Workbook', 'innerwear', 'Excel costing sheet covering fabric, trims, CM charges and overhead.', 'Factory-floor FOB and domestic costing template with fabric wastage formulas, trim consumption lines (thread, buttons, labels, polybag) and margin summary.', array['XLSX']::text[], true, 0, false, null, array['Woven & knit BOM breakdown sheet', 'Trim & packing cost worksheet', 'CMT and margin summary sheet']::text[], 'All garment categories', 'Spreadsheet template (.xlsx).', 'Single-user factory & merchandising license. Non-transferable.', 'tshirt', null, '{}'::text[], false, 'approved')
on conflict (slug) do nothing;

with upserted_product as (
  insert into public.products (slug, name, category, category_label, short_description, description, fabric_details, fit_details, care_instructions, price_inr, illustration, image_url, gallery_urls, size_chart, featured, is_active)
  values ('classic-cotton-tshirt', 'Classic Combed Cotton T-Shirt', 'essentials', 'Essentials', '180 GSM bio-washed single jersey, Regular fit', 'Daily-wear crew-neck T-shirt knitted from 30s combed ring-spun cotton yarn. Pre-shrunk and enzyme-washed for low pilling and consistent neckline recovery.', '100% combed cotton, 180 GSM single jersey, 1x1 rib neckband.', 'Regular block with reinforced shoulder taping.', 'Machine wash cold, gentle cycle. Dry in shade.', 599, 'tshirt', '/images/prod-tshirt.jpg', array['/images/prod-tshirt.jpg', '/images/prod-heavy-tee.jpg']::text[], '{"unit":"inches","note":"Finished garment measurements in inches. Tolerance +/- 0.5 inch.","rows":[{"size":"S","chest":"38","waist":"37","length":"27","shoulder":"17"},{"size":"M","chest":"40","waist":"39","length":"28","shoulder":"18"},{"size":"L","chest":"42","waist":"41","length":"29","shoulder":"19"},{"size":"XL","chest":"44","waist":"43","length":"30","shoulder":"20"},{"size":"XXL","chest":"46","waist":"45","length":"31","shoulder":"21"}]}'::jsonb, true, true)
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
  values ('mens-oxford-casual-shirt', 'Men''s Oxford Woven Shirt', 'mens', 'Men''s Wear', '145 GSM yarn-dyed Oxford cotton, Full sleeve', 'Full-sleeve button-down woven shirt cut from 40s double-ply Oxford cotton. Finished with a structured two-piece collar, split back yoke and locker loop.', '100% cotton Oxford weave, 145 GSM, mother-of-pearl finish buttons.', 'Tailored regular fit with back box pleat.', 'Cold machine wash; warm iron while slightly damp.', 1199, 'shirt', '/images/prod-shirt.jpg', array['/images/prod-shirt.jpg']::text[], '{"unit":"inches","note":"Measured flat across chest 1 inch below armhole. Pre-washed cotton.","rows":[{"size":"S","chest":"40","waist":"38","length":"28.5","shoulder":"17.5"},{"size":"M","chest":"42","waist":"40","length":"29.5","shoulder":"18.2"},{"size":"L","chest":"44","waist":"42","length":"30.5","shoulder":"19"},{"size":"XL","chest":"46","waist":"44","length":"31.5","shoulder":"19.8"},{"size":"XXL","chest":"48","waist":"46","length":"32","shoulder":"20.5"}]}'::jsonb, true, true)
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
  values ('womens-everyday-cotton-kurta', 'Women''s Everyday Cambric Kurta', 'womens', 'Women''s Wear', '120 GSM 60x60 cotton cambric, Straight cut', 'Breathable straight-cut kurta tailored in 60s cotton cambric with clean French side seams, deep in-seam pockets and a notched Mandarin neckline.', '100% cotton 60x60 cambric, 120 GSM, pre-shrunk.', 'Straight silhouette, calf length with 12-inch side slits.', 'Hand or gentle machine wash separately in cold water.', 899, 'kurta', '/images/prod-kurta.jpg', array['/images/prod-kurta.jpg']::text[], '{"unit":"inches","note":"Garment chest measurement; pick 2 to 3 inches above body bust.","rows":[{"size":"S","chest":"36","waist":"34","length":"43","shoulder":"14.5"},{"size":"M","chest":"38","waist":"36","length":"44","shoulder":"15"},{"size":"L","chest":"40","waist":"38","length":"44.5","shoulder":"15.5"},{"size":"XL","chest":"42","waist":"40","length":"45","shoulder":"16"},{"size":"XXL","chest":"44","waist":"42","length":"45.5","shoulder":"16.5"}]}'::jsonb, true, true)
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
  values ('heavyweight-240gsm-tee', 'Heavyweight 240 GSM Jersey Tee', 'essentials', 'Essentials', '240 GSM compact cotton, Boxy drop-shoulder', 'Thick, structured knit tee built for screen printing, embroidery and standalone wear. Features a dense 2.2 cm rib collar that holds shape after repeated washes.', '100% compact combed cotton, 240 GSM.', 'Relaxed boxy fit with slightly dropped shoulder.', 'Wash inside out at 30°C. Do not tumble dry.', 749, 'tshirt', '/images/prod-heavy-tee.jpg', array['/images/prod-heavy-tee.jpg', '/images/prod-tshirt.jpg']::text[], '{"unit":"inches","note":"Finished garment measurements in inches. Tolerance +/- 0.5 inch.","rows":[{"size":"S","chest":"38","waist":"37","length":"27","shoulder":"17"},{"size":"M","chest":"40","waist":"39","length":"28","shoulder":"18"},{"size":"L","chest":"42","waist":"41","length":"29","shoulder":"19"},{"size":"XL","chest":"44","waist":"43","length":"30","shoulder":"20"},{"size":"XXL","chest":"46","waist":"45","length":"31","shoulder":"21"}]}'::jsonb, false, true)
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
  values ('mens-twill-chino-trousers', 'Men''s Cotton Twill Chinos', 'mens', 'Men''s Wear', '265 GSM stretch twill, Tapered regular fit', 'Clean-front work and everyday trousers woven with 2% elastane for knee recovery. Bound internal waistband curtain, YKK brass zip and bartacked pockets.', '98% cotton, 2% elastane 3/1 twill, 265 GSM.', 'Mid-rise with a moderate taper from knee to hem.', 'Machine wash cold; line dry.', 1499, 'trousers', '/images/prod-chinos.jpg', array['/images/prod-chinos.jpg']::text[], '{"unit":"inches","note":"Actual waistband measurement with 1 inch ease. Standard 31 inch inseam.","rows":[{"size":"30","chest":"31","waist":"30.5","length":"40.5"},{"size":"32","chest":"33","waist":"32.5","length":"41"},{"size":"34","chest":"35","waist":"34.5","length":"41.5"},{"size":"36","chest":"37","waist":"36.5","length":"42"}]}'::jsonb, false, true)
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
  values ('studio-twill-work-apron', 'Pattern Maker & Tailor Work Apron', 'workwear', 'Studio Workwear', '310 GSM cotton canvas, Cross-back straps', 'Heavy canvas studio apron designed for cutting tables and sample rooms. Cross-back webbing relieves neck strain and holds shears, chalk, notchers and measuring tape.', '100% cotton duck canvas, 310 GSM, brass rivets.', 'Free size adjustable strap fit.', 'Spot clean or cold wash; air dry.', 699, 'shirt', '/images/prod-apron.jpg', array['/images/prod-apron.jpg']::text[], '{"unit":"inches","note":"Measured flat across chest 1 inch below armhole. Pre-washed cotton.","rows":[{"size":"S","chest":"40","waist":"38","length":"28.5","shoulder":"17.5"},{"size":"M","chest":"42","waist":"40","length":"29.5","shoulder":"18.2"},{"size":"L","chest":"44","waist":"42","length":"30.5","shoulder":"19"},{"size":"XL","chest":"46","waist":"44","length":"31.5","shoulder":"19.8"},{"size":"XXL","chest":"48","waist":"46","length":"32","shoulder":"20.5"}]}'::jsonb, false, true)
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
  values ('womens-linen-blend-tunic-shirt', 'Women''s Cotton-Linen Tunic Shirt', 'womens', 'Women''s Wear', '135 GSM 55% linen 45% cotton, Relaxed fit', 'Longline button-front tunic woven in breathable cotton-linen slub yarn with roll-tab sleeves and curved side hems.', '55% linen, 45% combed cotton, 135 GSM.', 'Relaxed fit; hip-covering back hem.', 'Gentle cold wash; steam or medium iron.', 1349, 'kurta', '/images/prod-tunic.jpg', array['/images/prod-tunic.jpg']::text[], '{"unit":"inches","note":"Garment chest measurement; pick 2 to 3 inches above body bust.","rows":[{"size":"S","chest":"36","waist":"34","length":"43","shoulder":"14.5"},{"size":"M","chest":"38","waist":"36","length":"44","shoulder":"15"},{"size":"L","chest":"40","waist":"38","length":"44.5","shoulder":"15.5"},{"size":"XL","chest":"42","waist":"40","length":"45","shoulder":"16"},{"size":"XXL","chest":"44","waist":"42","length":"45.5","shoulder":"16.5"}]}'::jsonb, false, true)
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
  values ('french-terry-studio-track-pants', '300 GSM French Terry Track Pants', 'essentials', 'Essentials', '300 GSM loopknit cotton, Tapered leg', 'Unbrushed 300 GSM French terry track pants with flatlock seam construction, deep zip-secure side pockets and woven cotton drawcord.', '100% cotton loopknit French terry, 300 GSM.', 'Tapered athletic cut with gusset ease.', 'Machine wash cold; dry flat.', 999, 'activewear', '/images/prod-joggers.jpg', array['/images/prod-joggers.jpg']::text[], '{"unit":"inches","note":"Actual waistband measurement with 1 inch ease. Standard 31 inch inseam.","rows":[{"size":"30","chest":"31","waist":"30.5","length":"40.5"},{"size":"32","chest":"33","waist":"32.5","length":"41"},{"size":"34","chest":"35","waist":"34.5","length":"41.5"},{"size":"36","chest":"37","waist":"36.5","length":"42"}]}'::jsonb, false, true)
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
  values ('heavy-canvas-chore-jacket', 'Cotton Drill Studio Chore Jacket', 'workwear', 'Studio Workwear', '320 GSM cotton drill, Three utility pockets', 'Boxy three-pocket utility jacket sewn with triple-needle felled seams and horn-style buttons. Currently awaiting next dye-lot restock.', '100% cotton drill weave, 320 GSM.', 'Relaxed workwear cut; layer-friendly armhole.', 'Cold wash separately.', 1899, 'shirt', '/images/prod-chore-jacket.jpg', array['/images/prod-chore-jacket.jpg']::text[], '{"unit":"inches","note":"Measured flat across chest 1 inch below armhole. Pre-washed cotton.","rows":[{"size":"S","chest":"40","waist":"38","length":"28.5","shoulder":"17.5"},{"size":"M","chest":"42","waist":"40","length":"29.5","shoulder":"18.2"},{"size":"L","chest":"44","waist":"42","length":"30.5","shoulder":"19"},{"size":"XL","chest":"46","waist":"44","length":"31.5","shoulder":"19.8"},{"size":"XXL","chest":"48","waist":"46","length":"32","shoulder":"20.5"}]}'::jsonb, false, true)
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
values ('cotton-yarn-rate-watch-december-2026', 'Tiruppur Yarn & Cotton Cloth Rates: What Tailors Should Budget Now', '30s combed cotton yarn edged up ₹2/kg in Tiruppur this week while 58-inch shirting cloth stayed steady.', 'Market Watch', 'Raghavendra Nair', 4, 'tshirt', '/images/journal-tiruppur-yarn.jpg', '[{"type":"paragraph","text":"Spinning mills across Tamil Nadu and Gujarat held firm on combed counts this week as seasonal orders picked up across Tiruppur and Surat. Combed 30s hosiery yarn traded near ₹274/kg ex-mill."},{"type":"heading","text":"What this means for stitching cost"},{"type":"paragraph","text":"For a standard 180 GSM crew-neck T-shirt using 0.28 kg of finished knitted fabric, a ₹4/kg swing in dyed jersey alters fabric cost by roughly ₹1.15 per piece before cutting wastage. Larger shifts come from dyeing charges rather than grey yarn."},{"type":"list","items":["Lock yarn or cloth rates for 45-day production windows on repeat tees and kurtas.","Keep 6% to 8% extra allowance on tubular single jersey when cutting mixed sizes.","Run a quick wash shrinkage check on sample fabric before cutting full rolls."]},{"type":"quote","text":"Clean pattern layout saves more margin on a 500-piece run than negotiating ₹2 off per kilo of yarn.","attribution":"Market note, Tiruppur"}]'::jsonb, true, true, '2026-12-10T09:00:00Z')
on conflict (slug) do nothing;

insert into public.posts (slug, title, excerpt, category, author, read_time_minutes, illustration, image_url, body, featured, published, published_at)
values ('why-accurate-patterns-cut-fabric-waste', 'How Clean Paper Patterns Save Cloth and Stitching Time', 'Small armhole and side-seam fit mistakes waste metres of cloth on bulk cuts and increase tailoring rework.', 'Pattern Room', 'Meenakshi Deshmukh', 5, 'shirt', '/images/journal-master-cutting.jpg', '[{"type":"paragraph","text":"When a sample shirt or kurta fits well on a mannequin, many workshops rush into cutting sizes without checking notch alignment. On the cutting table, mismatched notches force tailors to stretch or ease cloth unevenly, leading to puckered armholes."},{"type":"heading","text":"Three quick checks before cutting fabric"},{"type":"list","items":["Match sleeve cap and armhole curves after grading each size.","Keep uniform seam allowances across every piece so folders and guides work smoothly.","Mark clear grainline arrows and shrinkage notes directly on the paper pattern."]},{"type":"paragraph","text":"Fixing a paper pattern during the first sample saves hours of alteration rework later and keeps cloth end-bit waste low."}]'::jsonb, false, true, '2026-12-06T09:00:00Z')
on conflict (slug) do nothing;

insert into public.posts (slug, title, excerpt, category, author, read_time_minutes, illustration, image_url, body, featured, published, published_at)
values ('marker-efficiency-44-vs-58-inch-width', '44-Inch Panna vs 58-Inch Width: Which Cloth Saves More Money', 'Comparing how much cloth a full-sleeve shirt needs in 44-inch bazaar panna versus 58-inch mill fabric.', 'Production', 'Farhan Siddiqui', 4, 'shirt', '/images/journal-fabric-width.jpg', '[{"type":"paragraph","text":"Wholesale markets in Surat, Bhiwandi and Delhi commonly stock both 44-inch (narrow panna) and 58-inch (wide panna) shirting and cambric fabrics. Even when 44-inch cloth costs less per metre, wider cloth often makes each garment cheaper."},{"type":"heading","text":"Comparing a regular full-sleeve shirt"},{"type":"paragraph","text":"On 44-inch cloth, large chest and sleeve pieces leave narrow strips too thin for yokes or cuffs, pushing usage to 2.25–2.40 metres per shirt. On 58-inch wide fabric with nested sizes, consumption drops toward 1.65–1.75 metres."},{"type":"paragraph","text":"Always check your exact size mix using our Fabric Calculator before buying whole thaan rolls."}]'::jsonb, false, true, '2026-12-02T09:00:00Z')
on conflict (slug) do nothing;

insert into public.posts (slug, title, excerpt, category, author, read_time_minutes, illustration, image_url, body, featured, published, published_at)
values ('gsm-tolerance-and-shrinkage-testing', 'Quick Wash & Shrinkage Check Before Cutting New Cloth', 'A 10-minute water and iron check you can do in your shop before cutting kurta or shirt rolls.', 'Production', 'Ananya Kulkarni', 4, 'activewear', '/images/journal-wash-shrinkage.jpg', '[{"type":"paragraph","text":"Freshly bought cotton rolls often vary slightly in weight (GSM) and shrink 2% to 4% in length or width after the first wash. Cutting 100 kurtas or shirts before testing shrinkage is one of the fastest ways to miss customer sizing."},{"type":"list","items":["Cut three 50 cm x 50 cm fabric squares from a new roll.","Draw a 35 cm x 35 cm box along warp and weft threads with chalk or pen.","Dip in water, dry, press lightly with an iron, and measure the box again."]},{"type":"paragraph","text":"Enter the observed shrinkage percentage straight into the Garment One Fabric Calculator before placing your patterns."}]'::jsonb, false, true, '2026-11-27T09:00:00Z')
on conflict (slug) do nothing;

insert into public.posts (slug, title, excerpt, category, author, read_time_minutes, illustration, image_url, body, featured, published, published_at)
values ('tech-pack-checklist-for-small-brands', 'Simple Stitching & Measurement Sheet Every Boutique Needs', 'Clear measurement tables, stitch counts and button notes help your master tailor get samples right on the first try.', 'Pattern Room', 'Meenakshi Deshmukh', 5, 'kurta', '/images/journal-boutique-spec.jpg', '[{"type":"paragraph","text":"Many boutique owners only send reference photos on WhatsApp without writing down garment measurements or finishing notes. Master tailors then guess collar stiffness, pocket size and slit height, causing repeated sample delays."},{"type":"heading","text":"Four things to include with every sample"},{"type":"list","items":["Clear front and back sketch showing pocket, dart and placket placement.","Fabric quality, lining details, thread colour and button sizes.","Exact chest, waist, shoulder and length measurements for each size.","Washing and folding notes so final packing stays consistent."]}]'::jsonb, false, true, '2026-11-21T09:00:00Z')
on conflict (slug) do nothing;

insert into public.posts (slug, title, excerpt, category, author, read_time_minutes, illustration, image_url, body, featured, published, published_at)
values ('sourcing-cotton-cambric-and-poplin-india', 'Jaipur Cambric vs Cotton Poplin: Picking Cloth for Indian Summers', 'How 60x60 cambric and 40s poplin drape differently for women’s kurtas, shirts and daily summer wear.', 'Sourcing', 'Raghavendra Nair', 4, 'kurta', '/images/journal-cambric-poplin.jpg', '[{"type":"paragraph","text":"Both 60x60 cambric and 40s poplin are favourites across Indian summer collections, yet they feel very different when worn. Cambric uses finer yarns for a cool, airy fall suited to women’s kurtas, dresses and tunics. Poplin has denser weave strength for crisp men’s shirts."},{"type":"paragraph","text":"When buying from weaving centres in Jaipur, Erode or Ichalkaranji, always confirm whether the cloth is combed cotton and pre-shrunk before finalising piece rates."}]'::jsonb, false, true, '2026-11-15T09:00:00Z')
on conflict (slug) do nothing;
