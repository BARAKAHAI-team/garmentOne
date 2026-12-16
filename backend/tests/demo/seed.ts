import type { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import sharp from 'sharp';

export const users = ['Editor', 'Reader', 'Blocked'].map((name, i) => ({
  id: randomUUID(),
  name,
  phone: '91900000000' + (i + 1),
}));

const stories = [
  [
    4792064,
    'Soft wool and cotton yarn beside a half-finished knit',
    'How to read a fabric sample before you place an order',
    'A swatch can tell you how a garment will drape, recover and feel. Here’s what to check before you commit to a full roll.',
    0,
    'blog',
  ],
  [
    6347546,
    'A designer checking the fit on a dress form',
    'A better first fitting begins in the pattern room',
    'Mark the balance lines, compare both sides and record changes while the sample is still on the form.',
    1,
    'blog',
  ],
  [
    1210484,
    'Stacks of folded denim in different washes',
    'Inside the denim buying desk',
    'Buyers look beyond the price per metre when they compare the usable width and finish of three denim lots.',
    2,
    'news',
  ],
  [
    3735641,
    'A rail of neutral and pastel cotton shirts',
    'What a smaller colour range can do for a collection',
    'A tighter palette gives a small label room to test demand and reorder the shades its customers keep asking for.',
    3,
    'news',
  ],
  [
    461035,
    'Tailoring tools with thread and measuring tape',
    'Give your cutting table a five-minute reset',
    'A simple routine for keeping your paper patterns, shears and measurement notes in the right place.',
    1,
    'blog',
  ],
  [
    3738088,
    'A maker sewing a sample in her studio',
    'From sample to production in a small studio',
    'A sample review sheet keeps fit, trims and sewing decisions together when a second maker takes over.',
    3,
    'blog',
  ],
  [
    1482177,
    'A checked woven textile in cream and red',
    'Matching checks across a side seam',
    'A single reference line can help keep a woven repeat aligned when you cut the second panel.',
    0,
    'blog',
  ],
  [
    5698851,
    'A display of shirts on wooden hangers',
    'How independent shops plan their next reorder',
    'A look at what moves from the fitting room to the till, and why that matters when a shop places its next order.',
    2,
    'news',
  ],
] as const;
const notes = [
  [
    'Start with two labelled swatches',
    'Keep one piece untouched. Mark the grain on the second piece and draw a measured square inside the cut edges. Add the supplier, shade and batch reference to both labels.',
    'Compare them in the same light',
    'Wash and dry the marked piece as you expect the finished garment to be cared for. Measure the square again in both directions. Hold each sample by one corner and compare how the folds fall.',
    'The sample you keep is as useful as the one you test.',
    'Record the difference alongside your pattern notes. If a test changes the fit, make another sample before approving the roll.',
  ],
  [
    'Set a baseline',
    'Trace a waistline onto the sample and mark the centre front. Ask the wearer to stand comfortably and check that each line sits where you intended.',
    'Change one thing at a time',
    'Pin the shoulder, step back and check the hem. Photograph the front, side and back before you move a second seam.',
    'A useful fitting note names the seam, direction and amount.',
    'Transfer each change back to the paper pattern before you unpin the sample. Keep the original line in a different colour.',
  ],
  [
    'Compare like with like',
    'On the sample table, the darkest roll looks like the clear winner. Open the cloth and a narrow usable width changes the cost of cutting a pair of jeans.',
    'Measure what you can cut',
    'Lay out the largest pieces between the selvedges. Keep the grain consistent and count the number of complete sets that fit in the same length.',
    'A price per metre is only half the buying decision.',
    'Record the usable width next to the wash and quote date. That gives the next buyer a fair starting point when the mill offers a new lot.',
  ],
  [
    'Start with the rail',
    'A row of sample shirts shows where two near-identical colours are doing the same job. Removing one leaves more room for sizes in the other.',
    'Give the accent a purpose',
    'Put one contrasting shade beside each of the core colours. Check how it works across tops and bottoms, then ask the floor team which combinations customers try together.',
    'One strong pairing can carry several garments.',
    'Before placing a repeat order, review which sizes sold out first. A missing size can look like weak demand for the colour.',
  ],
  [
    'Clear the working edge',
    'Return loose pattern pieces to their envelopes and put the correct revision on top. Keep a tray for pieces that still need an approval.',
    'Set up the next cut',
    'Check the style number and the sample size. Lay the fabric face and grain notes beside the pattern before unrolling the cloth.',
    'A clean table makes a missing piece easier to spot.',
    'End the reset by counting the pattern pieces against the envelope and making a note of any substitutes.',
  ],
  [
    'Keep a physical reference',
    'Choose one approved garment to stay near the machine. Attach its style code, date and revision so the next maker knows which version to follow.',
    'Record the small details',
    'Stitch length, seam allowance and button spacing are easy to overlook in a photograph. Write them on a single sheet with a close-up of each finish.',
    'A good handover lets the second maker repeat a decision.',
    'Ask another maker to sew one unit from the notes. Update any instruction that required a conversation.',
  ],
  [
    'Choose a dominant stripe',
    'Find the strongest horizontal line in the repeat. Mark its intended position on the stitching line of the first pattern piece.',
    'Transfer at the seam',
    'Place the second pattern piece against the first at the seam line. Copy the mark across, then line up both pieces with the same stripe on the fabric.',
    'Match the stitching lines before you look at the cut edges.',
    'Baste a short section and open it out before committing to the full side seam.',
  ],
  [
    'Read the gaps on the rail',
    'A missing medium can hide demand for a style. Compare units sold with days in stock for each size before ranking the collection.',
    'Listen to fitting room notes',
    'Pair the sales report with a short list of requests for other sizes, lengths and colours. Look for a recurring reason why people leave without buying.',
    'A sold-out size and an unpopular size can both show zero sales today.',
    'A small repeat order gives a shop time to test that explanation before committing the rest of its buying budget.',
  ],
];

export async function seed(db: PGlite, origin: string, images: Map<string, Buffer>) {
  for (const u of users)
    await db.query('insert into auth.users(id,phone,raw_user_meta_data) values($1,$2,$3)', [
      u.id,
      u.phone,
      JSON.stringify({ full_name: u.name }),
    ]);
  await db.query("update profiles set role='admin' where id=$1", [users[0].id]);
  await db.query('update profiles set blocked=true where id=$1', [users[2].id]);
  const write = async (operation: string, data: object) =>
    (
      await db.query<{ result: { id: string } }>('select journal_write($1) result', [
        JSON.stringify({ actor: users[0].id, operation, data }),
      ])
    ).rows[0].result.id;
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const categories = [];
  for (const name of ['Textiles', 'Pattern room', 'Market watch', 'Production'])
    categories.push(await write('categories.save', { name, slug: slug(name) }));
  const tags = [];
  for (const name of ['Sourcing', 'Fit', 'Buying', 'Design'])
    tags.push(await write('tags.save', { name, slug: slug(name) }));
  for (const [photo] of stories) {
    const public_id = 'sample-' + photo;
    const bytes = readFileSync(path.join(__dirname, photo + '.jpg'));
    images.set(public_id, bytes);
    const { width, height } = await sharp(bytes).metadata();
    await write('media.save', { public_id, url: origin + '/demo-images/' + public_id, width, height });
  }
  const text = (type: string, value: string) => ({
    type,
    ...(type === 'heading' ? { attrs: { level: 2 } } : {}),
    content: [{ type: 'text', text: value }],
  });
  for (const [i, [photo, alt, title, excerpt, cat, kind]] of stories.entries()) {
    const [h1, p1, h2, p2, q, p3] = notes[i];
    const cover_url = origin + '/demo-images/sample-' + photo;
    const inline = origin + '/demo-images/sample-1482177';
    const content: object[] = [text('paragraph', excerpt), text('heading', h1), text('paragraph', p1)];
    if (i === 0)
      content.push({
        type: 'image',
        attrs: {
          src: inline,
          title: 'Follow the repeat across the swatch to spot changes in the weave.',
          alt: 'A close view of the woven check',
          size: 'wide',
        },
      });
    content.push(
      text('heading', h2),
      text('paragraph', p2),
      { type: 'blockquote', content: [text('paragraph', q)] },
      text('paragraph', p3),
    );
    await write('posts.save', {
      title,
      slug: slug(title),
      author: 'Garments One Editorial',
      excerpt,
      category_id: categories[cat],
      kind,
      minutes: 1,
      cover_url,
      cover_alt: alt,
      cover_caption: '',
      cover_focus: 'center',
      featured: i === 0,
      comments_enabled: true,
      seo_title: '',
      seo_description: '',
      media_urls: i === 0 ? [cover_url, inline] : [cover_url],
      tag_ids: [tags[cat]],
      status: 'published',
      publish_at: new Date(Date.now() - (i * 3 + 1) * 86400000).toISOString(),
      body: { type: 'doc', content },
    });
  }
  for (const [item, value, unit] of [
    ['Cotton (Shankar-6)', 55200, 'candy'],
    ['Combed yarn 30s', 292, 'kg'],
    ['Viscose', 178, 'kg'],
    ['Polyester staple', 108, 'kg'],
  ]) {
    await write('rates.save', {
      item,
      value,
      unit,
      rate_date: new Date().toISOString().slice(0, 10),
      note: 'Illustrative demo rate',
    });
  }
  await db.query(
    "insert into blog_comments(post_id,user_id,name,message,status) select id,$1,'Anika','Keeping an unwashed reference made it easier to compare two batches in our studio.','approved' from blog_posts where featured",
    [users[1].id],
  );
}
