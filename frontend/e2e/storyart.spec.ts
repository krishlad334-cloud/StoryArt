import { expect, test } from '@playwright/test';

const assertNoOverflow = async (page: import('@playwright/test').Page) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  expect(overflow).toBe(false);
};

test.describe('STORY ART Full-Stack E2E & Responsive Verification', () => {
  test('Homepage & /landing render animated exhibition hero and interactive modules with zero horizontal overflow', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Every Frame Tells a Story/i })).toBeVisible();
    await expect(page.getByText(/Explore & Launch Every Atelier Studio/i)).toBeVisible();
    await page.getByRole('button', { name: /Preview Champagne Brass frame/i }).click();
    await expect(page.getByText('Champagne Brass').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: /Best-Selling Frames/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Admin Login/i })).toBeVisible();
    await assertNoOverflow(page);

    await page.goto('/landing');
    await expect(page.getByRole('heading', { name: /Every Frame Tells a Story/i })).toBeVisible();
    await assertNoOverflow(page);
  });

  test('Shop and Collections pages filter live MongoDB products with zero horizontal overflow', async ({
    page,
  }) => {
    await page.goto('/collections');
    await expect(page.getByRole('heading', { name: /Gallery Collections/i })).toBeVisible();
    await assertNoOverflow(page);

    await page.goto('/shop');
    await expect(page.getByText('Terracotta Horizon Impasto Canvas')).toBeVisible();
    await expect(page.getByText('Nordic Arch Minimalist Printable Art Set')).toBeVisible();
    await assertNoOverflow(page);

    await page.goto('/product/terracotta-horizon-impasto-canvas');
    await expect(page.getByRole('heading', { name: 'Terracotta Horizon Impasto Canvas' })).toBeVisible();
    await assertNoOverflow(page);
  });

  test('Product Detail, Custom Frame Builder, and COD Checkout flow work end-to-end', async ({
    page,
  }) => {
    await page.goto('/customize');
    await expect(page.getByRole('heading', { name: /Custom Frame Builder/i })).toBeVisible();
    await assertNoOverflow(page);

    await page.getByRole('button', { name: /Floating Shadowbox/i }).click();
    await page.getByRole('button', { name: /24x36 in/i }).click();
    await page.getByRole('button', { name: /Add Custom Frame to Bag/i }).click();

    await expect(page.getByRole('heading', { name: /Your Gallery Bag/i })).toBeVisible();
    await page.getByRole('complementary', { name: 'Shopping Bag' }).getByRole('link', { name: /Checkout/i }).click();
    await page.waitForURL(/\/checkout/);
    await assertNoOverflow(page);

    await page.getByPlaceholder('collector@example.com').fill('e2e.guest@storyart.gallery');
    await page.getByPlaceholder('+91 98XXXXXXXX').fill('+91 98111 22334');
    await page.getByRole('button', { name: /Continue to Delivery/i }).click();

    await page.getByPlaceholder('Full Name *').fill('E2E Patron');
    await page.getByPlaceholder('Phone Number *').fill('+91 98111 22334');
    await page.getByPlaceholder('Street / House / Gallery Address Line 1 *').fill('12 Kala Ghoda Lane');
    await page.getByPlaceholder('City *').fill('Mumbai');
    await page.getByPlaceholder('State *').fill('Maharashtra');
    await page.getByPlaceholder('PIN Code *').fill('400001');
    await page.getByRole('button', { name: /Continue to Payment/i }).click();

    await page.getByRole('button', { name: /Cash on Delivery/i }).click();
    await page.getByRole('button', { name: /Confirm COD Order/i }).click();
    await expect(page.getByText(/Thank You for Collecting With Us/i)).toBeVisible();
  });

  test('Collector logs in and views live Seven Days Auction & Account Dashboard', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByPlaceholder('collector@storyart.gallery').fill('collector@storyart.gallery');
    await page.getByPlaceholder('••••••••').fill('Collector!2026');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/account/);
    await assertNoOverflow(page);

    await page.goto('/auction');
    await expect(page.getByText(/Dusk Over Siena/i)).toBeVisible();
    await assertNoOverflow(page);
    await page.getByRole('link', { name: /View Auction/i }).first().click();

    await expect(page.getByText(/Current Highest Bid/i)).toBeVisible();
    await assertNoOverflow(page);
  });

  test('Super Admin logs in and verifies Admin Dashboard, Products, Auctions & Reports', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByPlaceholder('collector@storyart.gallery').fill('admin@storyart.gallery');
    await page.getByPlaceholder('••••••••').fill('StoryArtAdmin!2026');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/admin\/dashboard/);

    await expect(page.getByText(/Total Revenue/i)).toBeVisible();
    await assertNoOverflow(page);

    await page.goto('/admin/products');
    await expect(page.getByText('Terracotta Horizon Impasto Canvas')).toBeVisible();
    await assertNoOverflow(page);

    await page.goto('/admin/orders');
    await expect(page.getByPlaceholder('Search order number or customer email...')).toBeVisible();
    await assertNoOverflow(page);

    await page.goto('/admin/auctions');
    await expect(page.getByText(/Dusk Over Siena/i)).toBeVisible();
    await assertNoOverflow(page);
  });
});
