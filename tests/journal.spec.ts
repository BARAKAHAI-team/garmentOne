import { expect, test, type Page } from '@playwright/test';
const sample = '/journal/how-to-read-a-fabric-sample-before-you-place-an-order';

async function signIn(page: Page, role: 'Admin' | 'Reader') {
  await expect(page.getByText('Local demo only')).toBeVisible();
  await page.getByRole('button', { name: role, exact: true }).click();
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByLabel('Verification code').fill('123456');
  await page.getByRole('button', { name: 'Verify & sign in' }).click();
  await page.waitForURL((url) => url.pathname !== '/sign-in');
  await expect(page.getByRole('banner').getByRole('button', { name: 'Sign out' })).toBeVisible();
}
async function admin(page: Page) {
  await page.goto('/admin/journal');
  await page.locator('main').getByRole('link', { name: 'Sign in', exact: true }).click();
  await signIn(page, 'Admin');
  await expect(page.getByRole('heading', { name: 'Articles' })).toBeVisible();
}
test('reader returns to the discussion, admin approves, guest can read', async ({ page, browser }) => {
  await page.goto('/journal');
  await expect(page.getByText(/Local demo · Sample articles/)).toBeVisible();
  await page.locator('.lead-story:visible').click();
  await page.getByRole('link', { name: 'Sign in to comment' }).click();
  await signIn(page, 'Reader');
  await expect(page).toHaveURL(sample + '#comments');
  const message = 'Our team kept two swatches to compare the finish.';
  await page.locator('textarea[name=message]').fill(message);
  await page.getByRole('button', { name: 'Post comment' }).click();
  await expect(page.getByText('Thanks. Your comment', { exact: false })).toBeVisible();
  await page.goto('/admin/journal');
  await expect(page.getByText(/does not have administrator access/)).toBeVisible();
  const editor = await browser.newPage({ baseURL: 'http://localhost:3000' });
  await admin(editor);
  await editor.getByRole('navigation', { name: 'Journal management' }).getByText('Comments').click();
  const comment = editor.locator('.panel').filter({ hasText: message });
  await comment.getByRole('button', { name: 'Approve' }).click();
  await expect(comment).toHaveCount(0);
  await editor.close();
  await page.getByRole('button', { name: 'Sign out' }).first().click();
  await expect(page).toHaveURL('/journal');
  await page.goto(sample);
  await expect(page.getByText(message)).toBeVisible();
});

test('admin publishes an illustrated news story, edits and deletes it', async ({ page }) => {
  await admin(page);
  await page.getByRole('link', { name: 'New article' }).click();
  const button = (name: string) => page.getByRole('button', { name, exact: true }).first();
  const title = 'A winter fabric report';
  await page.locator('[name=title]').fill(title);
  await page.locator('[name=excerpt]').fill('A production team compares two samples.');
  await page.locator('[name=kind]').selectOption('news');
  await button('New category').click();
  await page.locator('dialog input').first().fill('Seasonal');
  await button('Create category').click();
  await expect(page.locator('[name=category_id] option:checked')).toHaveText('Seasonal');
  await button('Add cover').click();
  await page.locator('dialog input[type=file]').setInputFiles('backend/tests/demo/461035.jpg');
  await page.locator('dialog [name=alt]').fill('Sewing tools');
  await button('Use as cover').click();
  await page.locator('.tiptap').click();
  await page.keyboard.type('Check the usable width.');
  await page.keyboard.press('Enter');
  await button('Article image').click();
  await page.locator('dialog .asset-thumb').nth(2).click();
  await page.locator('dialog [name=alt]').fill('Sample fabric');
  await page.locator('dialog [name=caption]').fill('Swatch comparison');
  await page.locator('dialog select').selectOption('wide');
  await button('Insert image').click();
  await page.locator('[name=status]').selectOption('published');
  await button('Preview').click();
  await expect(page.locator('dialog .prose figure[data-size=wide] img')).toBeVisible();
  await button('Close dialog').click();
  await button('Publish article').click();
  await expect(page.getByText('Article saved.')).toBeVisible();
  await page.goto('/journal/a-winter-fabric-report');
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.locator('.prose figcaption:visible')).toHaveText('Swatch comparison');
  await page.goto('/admin/journal');
  await page.getByRole('link', { name: title, exact: true }).click();
  await expect(page.locator('.tiptap img')).toBeVisible();
  await page.locator('[name=title]').fill('Revised winter report');
  await button('Save changes').click();
  await expect(page.getByText('Article saved.')).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await button('Delete Revised winter report').click();
  await expect(page.getByRole('link', { name: 'Revised winter report', exact: true })).toHaveCount(0);
});

test('search, tag navigation, mobile layouts, rates and sitemap', async ({ page, request }) => {
  await admin(page);
  await page.goto('/admin/journal/rates');
  for (const [key, value] of Object.entries({
    item: 'Test flax',
    unit: 'kg',
    value: '256.45',
    note: 'Sample',
  })) {
    await page.locator('[name=' + key + ']').fill(value);
  }
  await page.getByRole('button', { name: 'Add rate' }).click();
  await expect(page.getByText('Test flax', { exact: true })).toBeVisible();
  await page.goto('/market-rates');
  await expect(page.getByRole('cell', { name: 'Test flax' })).toBeVisible();
  await page.goto('/journal');
  const input = page.getByRole('searchbox');
  await input.fill('fabric sample');
  await input.press('Enter');
  await expect(page.getByRole('heading', { name: 'Search results' })).toBeVisible();
  await expect(page.locator('.story-card:visible')).toHaveCount(1);
  await page.locator('.story-card:visible').click();
  await page.getByRole('link', { name: '#Sourcing' }).click();
  await expect(page).toHaveURL('/journal?tag=sourcing');
  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of [
    '/',
    '/journal',
    '/journal?kind=news',
    sample,
    '/market-rates',
    '/admin/journal',
    '/admin/journal/new',
    '/admin/journal/topics',
    '/admin/journal/comments',
    '/admin/journal/rates',
    '/admin/journal/media',
  ]) {
    await page.goto(path);
    await expect(page.locator('main h1:visible').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBe(0);
  }
  const sitemap = await request.get('/sitemap.xml');
  expect(await sitemap.text()).toContain(sample);
});

test('platform home and Journal are separate on desktop and mobile', async ({ page }) => {
  await page.goto('/');
  const main = page.getByRole('navigation', { name: 'Main', exact: true });
  await expect(main.getByRole('link')).toHaveText(['Home', 'Journal']);
  await expect(main.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
  await expect(page).toHaveTitle('Garments One');
  await expect(page.locator('link[rel=canonical]')).toHaveJSProperty('href', 'http://localhost:3000/');
  await expect(page.getByText('Platform scaffold is running.')).toBeVisible();
  await expect(page.getByText('Backend status')).toBeVisible();
  await expect(page.getByText(/ok — garments-one-backend/)).toBeVisible();
  await expect(page.getByRole('searchbox')).toHaveCount(0);
  await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
  const journal = main.getByRole('link', { name: 'Journal' });
  await journal.click();
  await expect(page).toHaveURL('/journal');
  await expect(page.getByRole('heading', { name: 'Industry Journal' })).toBeVisible();
  await expect(journal).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'http://localhost:3000/journal');
  const sections = page.getByRole('navigation', { name: 'Journal sections' });
  await sections.getByRole('link', { name: 'Blog' }).click();
  await expect(page).toHaveURL('/journal?kind=blog');
  await expect(page.getByRole('heading', { name: 'The Blog' })).toBeVisible();
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(journal).toBeVisible();
  await sections.getByRole('link', { name: 'Industry news' }).click();
  await expect(page).toHaveURL('/journal?kind=news');
  await expect(page.getByRole('heading', { name: 'Industry News' })).toBeVisible();
  await expect(main.getByRole('link')).toHaveText(['Home', 'Journal']);
  await expect(journal).toHaveAttribute('aria-current', 'page');
  await sections.getByRole('link', { name: 'Market rates' }).click();
  await expect(page).toHaveURL('/market-rates');
  await expect(journal).toHaveAttribute('aria-current', 'page');
  await main.getByRole('link', { name: 'Home' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByText('Backend status')).toBeVisible();
  await journal.click();
  await expect(page).toHaveURL('/journal');
  await page.getByRole('banner').getByRole('link', { name: 'Garments One home' }).click();
  await expect(page).toHaveURL('/');
});

test('admin signs in from Home and opens Journal through Administration', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click();
  await signIn(page, 'Admin');
  await expect(page).toHaveURL('/');
  const main = page.getByRole('navigation', { name: 'Main', exact: true });
  await expect(main.getByRole('link')).toHaveText(['Home', 'Journal', 'Admin']);
  await main.getByRole('link', { name: 'Admin' }).click();
  await expect(page).toHaveURL('/admin');
  await expect(page.getByRole('heading', { name: 'Administration' })).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole('main').getByRole('link', { name: 'Journal', exact: true }).click();
  await expect(page).toHaveURL('/admin/journal');
  await expect(page.getByRole('heading', { name: 'Articles' })).toBeVisible();
  await expect(main.getByRole('link', { name: 'Admin' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('navigation', { name: 'Journal management' }).getByRole('link')).toHaveText([
    'Articles', 'Comments', 'Media', 'Categories & tags', 'Market rates',
  ]);
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Admin' }).click();
  await expect(page).toHaveURL('/admin');
  await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/');
  await expect(main.getByRole('link')).toHaveText(['Home', 'Journal']);
});

test('admin entry requires a session and rejects reader accounts', async ({ page }) => {
  await page.goto('/admin');
  await page.getByRole('main').getByRole('link', { name: 'Sign in', exact: true }).click();
  await signIn(page, 'Reader');
  await expect(page).toHaveURL('/admin');
  await expect(page.getByText(/does not have administrator access/)).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main', exact: true }).getByRole('link')).toHaveText([
    'Home', 'Journal',
  ]);
  await page.goto('/admin/journal/new');
  await expect(page.getByText(/does not have administrator access/)).toBeVisible();
  await expect(page.locator('[name=title]')).toHaveCount(0);
});
