import { expect, request as playwrightRequest, test, type Page } from '@playwright/test';

const selectDropdownOption = async (
  page: Page,
  comboboxName: RegExp,
  searchPlaceholder: RegExp,
  optionLabel: string
) => {
  await page.getByRole('combobox', { name: comboboxName }).click();
  const searchInput = page.getByPlaceholder(searchPlaceholder);
  await searchInput.fill(optionLabel);
  await page.getByRole('option', { name: optionLabel, exact: true }).click();
};

const assertNoOverflow = async (page: import('@playwright/test').Page) => {
  const overflow = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > vw) {
      return `scrollWidth ${document.documentElement.scrollWidth} > ${vw}`;
    }

    const candidates = Array.from(
      document.querySelectorAll('main, main section, main nav, main form, main input, main button')
    ) as HTMLElement[];

    for (const el of candidates) {
      if (el.offsetParent === null) continue;
      if (el.closest('.storyart-marquee-mask, .overflow-x-auto, [data-allow-x-scroll="true"]')) {
        continue;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && (rect.right > vw + 2 || rect.left < -2)) {
        return `${el.tagName}.${el.className} clipped (${Math.round(rect.left)}..${Math.round(rect.right)} vs vw ${vw})`;
      }
    }
    return null;
  });
  expect(overflow).toBeNull();
};

const assertVisibleImagesLoaded = async (page: import('@playwright/test').Page) => {
  await page.waitForLoadState('domcontentloaded');
  await expect
    .poll(async () => {
      const broken = await page.evaluate(async () => {
        const imgs = Array.from(document.querySelectorAll('main img')) as HTMLImageElement[];
        const visibleImgs = imgs.filter((img) => img.offsetParent !== null);
        if (visibleImgs.length === 0) return ['NO_VISIBLE_IMAGES'];

        for (const img of visibleImgs) {
          if (!img.complete || img.naturalWidth === 0) {
            img.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'center' });
          }
        }
        await new Promise((r) => setTimeout(r, 400));

        const failures: string[] = [];
        for (const img of visibleImgs) {
          if (!img.complete || img.naturalWidth === 0) {
            failures.push(img.currentSrc || img.src || 'unknown-src');
          }
        }
        return failures;
      });
      return broken;
    }, { timeout: 25000 })
    .toEqual([]);
};

const assertCanvasPhotoAssetsAreHealthy = async (
  page: import('@playwright/test').Page
) => {
  for (const assetPath of [
    '/images/hero-gallery.jpg',
    '/images/canvas-art/wall-art-living-room.jpg',
    '/images/impasto-terracotta-oak.jpg',
    '/images/canvas-earth-horizon.jpg',
    '/images/canvas-art/eucalyptus-diptych-canvas.jpg',
    '/images/canvas-art/wildflower-meadow-canvas.jpg',
  ]) {
    const response = await page.request.get(new URL(assetPath, page.url()).toString());
    expect(response.ok()).toBe(true);
    expect(response.headers()['content-type']).toMatch(/image\/jpeg/i);
  }
};

const signInAsCollector = async (
  page: Page,
  redirectTo = '/',
  email = 'collector@storyart.gallery',
  password = 'Collector!2026'
) => {
  await page.goto(`/login?redirect=${encodeURIComponent(redirectTo)}`);
  await page.getByLabel(/Email Address, Mobile Number, or Login ID/i).fill(email);
  await page.getByPlaceholder('••••••••').fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await page.waitForURL((url) => url.pathname === (redirectTo.split('?')[0] || '/'));
};

test.describe('STORY ART Canvas Storefront E2E & Responsive Verification', () => {
  test('Landing page (/ & /landing) opens directly without login, protected flows require fast login, and session clears on browser close', async ({
    browser,
    page,
  }) => {
    // 1. Opening shared landing URL directly opens Landing Page instead of Login Page
    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: /Canvas art for walls with a story/i })).toBeVisible();

    await page.goto('/landing');
    await expect(page).toHaveURL(/\/landing$/);
    await expect(page.getByRole('heading', { name: /Canvas art for walls with a story/i })).toBeVisible();

    // 2. Proceeding further beyond landing (Shop, Collections, Auction, Account, Admin) enforces login
    for (const protectedRoute of ['/shop', '/collections', '/auction', '/account/profile']) {
      await page.goto(protectedRoute);
      await page.waitForURL(/\/login/);
      await expect(page.getByRole('heading', { name: /Collector Sign In/i })).toBeVisible();
    }

    await page.goto('/admin/dashboard');
    await page.waitForURL(/\/admin\/login/);
    await expect(page.getByRole('heading', { name: /Administrator Sign In/i })).toBeVisible();

    // 3. Clicking forward from Landing -> Shop prompts login and signs in fast (< 2.5s) back to /shop
    await page.goto('/');
    await page.getByRole('link', { name: 'Shop canvas art', exact: true }).first().click();
    await page.waitForURL(/\/login\?redirect=%2Fshop/);

    await page.getByLabel(/Email Address, Mobile Number, or Login ID/i).fill('collector@storyart.gallery');
    await page.getByPlaceholder('••••••••').fill('Collector!2026');
    const loginStartMs = Date.now();
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/shop$/);
    const loginDurationMs = Date.now() - loginStartMs;
    expect(loginDurationMs).toBeLessThan(2500);
    await expect(page.getByRole('heading', { name: /Canvas Art for Every Room/i })).toBeVisible();

    const localStorageAuthCount = await page.evaluate(() =>
      ['story_art_access_token', 'story_art_refresh_token', 'story_art_user_role'].filter((key) =>
        Boolean(window.localStorage.getItem(key))
      ).length
    );
    expect(localStorageAuthCount).toBe(0);

    const sessionCookies = await page.context().cookies();
    const accessCookie = sessionCookies.find((c) => c.name === 'story_art_session_access');
    expect(accessCookie?.value).toBeTruthy();
    expect(accessCookie?.expires).toBe(-1);

    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /Canvas Art for Every Room/i })).toBeVisible();

    const secondTab = await page.context().newPage();
    await secondTab.goto('/collections');
    await expect(secondTab.getByRole('heading', { name: /Canvas Collections/i })).toBeVisible();

    await page.goto('/admin/dashboard');
    await expect(page).not.toHaveURL(/\/admin\/dashboard/);

    const freshBrowserContext = await browser.newContext();
    try {
      const restartedPage = await freshBrowserContext.newPage();
      await restartedPage.goto('/');
      await expect(restartedPage).toHaveURL(/\/$/);
      await expect(restartedPage.getByRole('heading', { name: /Canvas art for walls with a story/i })).toBeVisible();
      await restartedPage.goto('/shop');
      await restartedPage.waitForURL(/\/login/);
    } finally {
      await freshBrowserContext.close();
    }

    await page.goto('/account/profile');
    await page.locator('button:visible', { hasText: 'Sign Out' }).first().click();
    await page.waitForURL(/\/login/);
    await expect(page.getByRole('heading', { name: /Collector Sign In/i })).toBeVisible();
    await expect(
      page.evaluate(() => window.sessionStorage.getItem('story_art_access_token'))
    ).resolves.toBeNull();
    await secondTab.waitForURL(/\/login/);
    await secondTab.close();
  });

  test('Homepage & /landing render the canvas collection with zero horizontal overflow', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Canvas art for walls with a story/i })).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Shop canvas art', exact: true }).first()
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: /Canvas favourites/i })).toBeVisible();
    await expect(
      page.getByRole('link', { name: /Terracotta Horizon Impasto Canvas/i }).first()
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: /Raw Linen & Sienna Earth Gallery Canvas/i }).first()
    ).toBeVisible();
    await assertNoOverflow(page);
    await assertCanvasPhotoAssetsAreHealthy(page);
    await assertVisibleImagesLoaded(page);

    const waButton = page.locator('a[aria-label="Message STORY ART Curator on WhatsApp"]');
    await expect(waButton).toBeVisible();
    await expect
      .poll(async () => decodeURIComponent((await waButton.getAttribute('href')) || ''))
      .toContain(
        'Hello StoryArt, Art Made To Live With. I saw your collection on the website and want guidance on selecting a canvas artwork and wall blinders for my wall.'
      );
    const homeOrigin = new URL(page.url()).origin;
    await expect
      .poll(async () => decodeURIComponent((await waButton.getAttribute('href')) || ''))
      .toContain(`Website: ${homeOrigin}/`);

    await page.goto('/landing');
    await expect(page.getByRole('heading', { name: /Canvas art for walls with a story/i })).toBeVisible();
    await assertNoOverflow(page);
  });

  test('An empty homepage feed still shows the supplied canvas artworks', async ({ page }) => {
    await page.route('**/api/v1/homepage*', (route) =>
      route.fulfill({
        json: {
          success: true,
          data: {
            sections: [],
            categories: [],
            featured: [],
            bestsellers: [],
            newArrivals: [],
            limitedEdition: [],
            liveAuctions: [],
          },
        },
      })
    );
    await page.goto('/');

    for (const title of [
      'Alpine Sunset Five-Panel Canvas Set',
      'Together at Golden Hour Canvas Duo',
      'Soft Petal Abstract Canvas',
      'Family Moments Gallery Canvas Set',
    ]) {
      const card = page.getByRole('link', { name: new RegExp(title, 'i') });
      await expect(card).toBeVisible();
      await card.scrollIntoViewIfNeeded();
      await expect(card.locator('img')).toHaveClass(/object-contain/);
      await expect
        .poll(() =>
          card.locator('img').evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)
        )
        .toBe(true);
    }
  });

  test('Mobile navigation, category cards, and newsletter controls fit a phone viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await signInAsCollector(page, '/');
    await expect(page.getByRole('banner').getByRole('link', { name: /STORY ART/i }).first()).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Mobile app navigation' })).toBeVisible();
    const highlightsRegion = page.locator('[aria-label="Gallery highlights"]');
    await highlightsRegion.scrollIntoViewIfNeeded();
    const mobileTrack = highlightsRegion.locator('.storyart-marquee-track');
    await expect(mobileTrack).toBeVisible();
    const marqueeMetrics = await mobileTrack.evaluate((el) => {
      const style = window.getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return {
        animationName: style.animationName,
        animationPlayState: style.animationPlayState,
        height: rect.height,
      };
    });
    expect(marqueeMetrics.animationName).toBe('storyart-marquee');
    expect(marqueeMetrics.animationPlayState).toBe('running');
    expect(marqueeMetrics.height).toBeLessThan(48);
    await assertNoOverflow(page);

    await page.goto('/shop');
    await expect(page.getByRole('button', { name: 'Roller Blinds', exact: true })).toBeVisible();
    await assertNoOverflow(page);
    await expect(page.locator('header a[aria-label="STORY ART Home"]')).toBeVisible();
    await expect(page.locator('header a[aria-label="Wishlist"]')).toBeHidden();
    await expect(page.locator('header a[aria-label="Sign In"]')).toBeHidden();
    await expect(page.locator('header a[aria-label="My Account"]')).toBeHidden();
    await expect(page.locator('header').getByRole('button', { name: /^Notifications/i })).toBeVisible();

    const mobileBottomNav = page.getByRole('navigation', { name: 'Mobile app navigation' });
    await expect(mobileBottomNav).toBeVisible();
    for (const label of ['Home', 'Shop', 'Blinds', 'Auction', 'Account']) {
      await expect(mobileBottomNav.getByRole('link', { name: label })).toBeVisible();
    }
    await expect(page.locator('footer')).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Admin Login|Admin Dashboard/i })).toHaveCount(0);

    await page.goto('/collections');
    await expect(page.locator('footer')).toHaveCount(0);
    await page.goto('/auction');
    await expect(page.locator('footer')).toHaveCount(0);

    await page.goto('/');
    await expect(page.getByRole('heading', { name: /A little art in your inbox/i })).toHaveCount(0);
    await page.locator('footer').scrollIntoViewIfNeeded();
    const emailInput = page.locator('footer input[placeholder="Your email address"]');
    const subscribeButton = page.locator('footer form button[type="submit"]');
    await expect(emailInput).toHaveCSS('height', '44px');
    const inputWidth = await emailInput.evaluate((element) => element.getBoundingClientRect().width);
    const buttonWidth = await subscribeButton.evaluate((element) => element.getBoundingClientRect().width);
    expect(buttonWidth).toBeCloseTo(inputWidth, 1);
    await expect(
      page.locator('footer').getByRole('link', { name: /Admin Login|Admin Dashboard/i })
    ).toBeVisible();
    await assertNoOverflow(page);

    const categoryHeading = page.getByRole('heading', { name: 'Shop canvas by style' });
    await expect(categoryHeading).toBeVisible();
    const categorySection = categoryHeading.locator('xpath=ancestor::section[1]');
    const categoryCard = categorySection.locator('.snap-x > a').first();
    const categoryCardWidth = await categoryCard.evaluate(
      (element) => element.getBoundingClientRect().width
    );
    expect(categoryCardWidth).toBeGreaterThan(200);
    expect(categoryCardWidth).toBeLessThanOrEqual(288);
    const bestsellerCard = page
      .getByRole('link', { name: /Terracotta Horizon Impasto Canvas/i })
      .first();
    const bestsellerCardWidth = await bestsellerCard.evaluate(
      (element) => element.getBoundingClientRect().width
    );
    expect(bestsellerCardWidth).toBeGreaterThan(300);
    await expect(
      page.getByRole('link', { name: /Raw Linen & Sienna Earth Gallery Canvas/i }).first()
    ).toBeVisible();
    await assertNoOverflow(page);
  });

  test('Shop and Collections pages filter live MongoDB products with zero horizontal overflow', async ({
    page,
  }) => {
    await signInAsCollector(page, '/collections');
    await expect(page.getByRole('heading', { name: /Canvas Collections/i })).toBeVisible();
    await assertNoOverflow(page);
    await assertVisibleImagesLoaded(page);

    const productsResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes('/api/v1/products?') && response.request().method() === 'GET'
    );
    await page.goto('/shop');
    const productsResponse = await productsResponsePromise;
    expect(productsResponse.ok()).toBe(true);
    const productsPayload = (await productsResponse.json()) as {
      data: Array<{ title: string; slug: string }>;
    };
    const firstProduct = productsPayload.data[0];
    expect(firstProduct).toBeTruthy();
    await expect(page.getByText(firstProduct.title, { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Canvas Art for Every Room/i })).toBeVisible();
    await assertNoOverflow(page);
    await assertVisibleImagesLoaded(page);

    await page.goto('/shop?category=roller-blinds');
    await expect(page.getByRole('heading', { name: /Designer Printed Roller Blinds/i })).toBeVisible();
    await expect(
      page.getByRole('link', { name: /Emerald Botanical Leaf Trellis Roller Blind/i }).first()
    ).toBeVisible();
    await assertNoOverflow(page);
    await assertVisibleImagesLoaded(page);

    await page.goto(`/product/${firstProduct.slug}`);
    await expect(page.getByRole('heading', { name: firstProduct.title })).toBeVisible();
    await assertNoOverflow(page);
    await assertVisibleImagesLoaded(page);
  });

  test('Canvas product detail, cart, and COD checkout flow work end-to-end', async ({
    page,
  }) => {
    test.skip(
      process.env.E2E_ALLOW_ORDER_MUTATIONS !== 'true',
      'This test creates a COD order; enable it only against an isolated test database.'
    );

    const apiBase = process.env.E2E_API_URL || 'http://localhost:5000/api/v1';
    const uniqueSuffix = `${Date.now()}${Math.floor(100 + Math.random() * 899)}`;
    const checkoutEmail = `checkout.e2e.${uniqueSuffix}@storyart.gallery`;
    const checkoutMobile = `97${uniqueSuffix.slice(-8)}`;
    const checkoutPassword = 'CheckoutPass!2026';

    const isolatedApi = await playwrightRequest.newContext();
    try {
      const otpRes = await isolatedApi.post(`${apiBase}/auth/register/send-otp`, {
        data: { name: 'E2E Patron', email: checkoutEmail, mobile: checkoutMobile, channel: 'email' },
      });
      expect(otpRes.ok()).toBe(true);
      const otpBody = (await otpRes.json()) as {
        data: { verificationId: string; devOtpPreview: string };
      };

      const verifyRes = await isolatedApi.post(`${apiBase}/auth/register/verify-otp`, {
        data: {
          verificationId: otpBody.data.verificationId,
          otp: otpBody.data.devOtpPreview,
        },
      });
      expect(verifyRes.ok()).toBe(true);
      const verifyBody = (await verifyRes.json()) as { data: { completionToken: string } };

      const completeRes = await isolatedApi.post(`${apiBase}/auth/register/complete`, {
        data: {
          verificationId: otpBody.data.verificationId,
          completionToken: verifyBody.data.completionToken,
          password: checkoutPassword,
          confirmPassword: checkoutPassword,
        },
      });
      expect(completeRes.status()).toBe(201);
    } finally {
      await isolatedApi.dispose();
    }

    await signInAsCollector(page, '/', checkoutEmail, checkoutPassword);
    const token = await page.evaluate(() => window.sessionStorage.getItem('story_art_access_token'));
    const productsResponse = await page.request.get(
      `${apiBase}/products?category=canvas-art&limit=1`,
      token ? { headers: { Authorization: `Bearer ${token}` } } : undefined
    );
    expect(productsResponse.ok()).toBe(true);
    const productsPayload = (await productsResponse.json()) as {
      data: Array<{ title: string; slug: string }>;
    };
    const product = productsPayload.data[0];
    expect(product).toBeTruthy();

    await page.goto(`/product/${product.slug}`);
    await expect(page.getByRole('heading', { name: product.title })).toBeVisible();
    await expect(page.getByText('Unframed canvas artwork', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: /Add to Bag/i }).first().click();

    await expect(page.getByRole('heading', { name: /Your Gallery Bag/i })).toBeVisible();
    await page.getByRole('complementary', { name: 'Shopping Bag' }).getByRole('link', { name: /Checkout/i }).click();
    await page.waitForURL(/\/checkout/);
    await assertNoOverflow(page);

    await expect(page.getByText(/Signed in as E2E Patron/i)).toBeVisible();
    await page.getByRole('button', { name: /Continue to Delivery/i }).click();

    await page.getByPlaceholder('Full Name *').fill('E2E Patron');
    await page.getByPlaceholder('Phone Number *').fill('+91 98111 22334');
    await page.getByPlaceholder('Street / House / Gallery Address Line 1 *').fill('12 CG Road Navrangpura');
    await selectDropdownOption(page, /State \*/i, /Search state or UT/i, 'Gujarat');
    await selectDropdownOption(page, /City \*/i, /Search city in Gujarat/i, 'Ahmedabad');
    await page.getByPlaceholder('PIN Code *').fill('380009');
    await page.getByRole('button', { name: /Continue to Payment/i }).click();

    await page.getByRole('tab', { name: /Cash on Delivery/i }).click();
    await page.getByRole('button', { name: /Confirm COD Order/i }).click();
    await expect(page.getByText(/Thank You for Collecting With Us/i)).toBeVisible();
  });

  test('Collector logs in and is kept within the canvas storefront', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByLabel(/Email Address, Mobile Number, or Login ID/i).fill('collector@storyart.gallery');
    await page.getByPlaceholder('••••••••').fill('WrongPass!999');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page.getByText(/Invalid email, mobile number, or password/i)).toBeVisible();

    await page.getByPlaceholder('••••••••').fill('Collector!2026');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/account/);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForURL(/\/account/);
    const accountNavName =
      (page.viewportSize()?.width ?? 1440) < 1024 ? 'Account sections' : 'Collector account menu';
    await expect(page.getByRole('navigation', { name: accountNavName })).toBeVisible();
    await assertNoOverflow(page);

    await page.goto('/');
    const collectorBell = page.locator('header').getByRole('button', { name: /^Notifications/i });
    await expect(collectorBell).toBeVisible();
    await collectorBell.click();
    const collectorDialog = page.getByRole('dialog', { name: 'Collector notifications' });
    await expect(collectorDialog).toBeVisible();
    await expect(collectorDialog.getByRole('link', { name: /View all activity/i })).toBeVisible();
    await assertNoOverflow(page);
    await page.keyboard.press('Escape');
    await expect(collectorDialog).toBeHidden();

    await page.goto('/account/orders');
    const firstOrderLink = page.locator('a[href^="/account/orders/"]').first();
    if (await firstOrderLink.count()) {
      await firstOrderLink.click();
      await page.waitForURL(/\/account\/orders\/.+/);
      await expect(page.getByRole('button', { name: /Print Bill \/ Invoice/i })).toBeVisible();
      await page.emulateMedia({ media: 'print' });
      await expect(page.getByText(/Tax Invoice \/ Retail Bill/i)).toBeVisible();
      const orderInvoiceArticle = page.locator('article[aria-label^="Tax Invoice for Order"]');
      await expect(orderInvoiceArticle.getByText(/Order & Fulfillment Status/i)).toBeVisible();
      await expect(orderInvoiceArticle.getByText(/Payment Method/i)).toHaveCount(0);
      await expect(orderInvoiceArticle.getByText(/Payment Status Summary/i)).toHaveCount(0);
      await expect(orderInvoiceArticle.getByText(/Transaction & UPI Ref ID/i)).toHaveCount(0);
      await expect(page.locator('header')).toBeHidden();
      await expect(page.locator('footer')).toBeHidden();
      await page.emulateMedia({ media: 'screen' });
    }

    await page.goto('/auction');
    await expect(page.getByRole('heading', { name: /Canvas Live Auction/i })).toBeVisible();
    const viewAuctionBtn = page.getByRole('link', { name: /View Auction/i }).first();
    await expect(viewAuctionBtn).toBeVisible();
    await assertNoOverflow(page);
    await assertVisibleImagesLoaded(page);
    await viewAuctionBtn.click();
    await page.waitForURL(/\/auction\/.+/);
    await expect(page.getByText(/Verified Bid History/i)).toBeVisible();
    await assertNoOverflow(page);

    // Collector must not gain access to Admin Portal (middleware or AdminLayout guard blocks customer role)
    await page.goto('/admin/dashboard');
    await expect(page).not.toHaveURL(/\/admin\/dashboard/);
    await page.goto('/admin/login');
    await expect(page.getByText(/Currently signed in as Customer/i)).toHaveCount(0);
    await expect(page.getByRole('heading', { name: /Administrator Sign In/i })).toBeVisible();
  });

  test('Admin Portal /admin/login works, persists across page refresh, and gallery thumbnails switch cleanly', async ({
    page,
  }) => {
    await page.goto('/admin/login');
    await expect(page.getByText(/Currently signed in as Customer/i)).toHaveCount(0);
    await page
      .getByLabel(/Admin Email or Login ID/i)
      .fill(process.env.E2E_ADMIN_LOGIN_ID || 'user');
    await page
      .getByPlaceholder('••••••••')
      .fill(process.env.E2E_ADMIN_PASSWORD || 'StoryArtAdmin!2026');
    await page.getByRole('button', { name: /Sign In to Admin Portal/i }).click();
    await page.waitForURL(/\/admin\/dashboard/);
    const toastStatus = page.getByTestId('toast-viewport').locator('[role="status"]').first();
    await expect(toastStatus).toBeVisible();
    const toastBox = await toastStatus.boundingBox();
    const viewport = page.viewportSize() ?? { width: 1440, height: 900 };
    expect(toastBox).toBeTruthy();
    if (toastBox) {
      expect(toastBox.y).toBeGreaterThanOrEqual(0);
      expect(toastBox.y + toastBox.height).toBeLessThan(viewport.height * 0.35);
      expect(toastBox.x).toBeGreaterThanOrEqual(0);
      expect(toastBox.x + toastBox.width).toBeLessThanOrEqual(viewport.width + 1);
    }
    await expect(page.getByText(/Total Revenue/i)).toBeVisible();
    await expect(page.getByText(/Media: MongoDB Atlas/i)).toHaveCount(0);
    await expect(page.getByText(/Shiprocket:/i)).toHaveCount(0);
    await expect(page.getByText(/Email OTP:/i)).toHaveCount(0);
    await expect(page.getByText(/SMS OTP:/i)).toHaveCount(0);
    await expect(page.getByText(/^Razorpay:/i)).toHaveCount(0);

    // Verify full browser refresh preserves authenticated admin session
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page).toHaveURL(/\/admin\/dashboard/);
    await expect(page.getByText(/Total Revenue/i)).toBeVisible();
    await expect(page.getByText(/Media: MongoDB Atlas/i)).toHaveCount(0);
    await expect(page.getByText(/Shiprocket:/i)).toHaveCount(0);
    await expect(page.getByText(/Email OTP:/i)).toHaveCount(0);
    await expect(page.getByText(/SMS OTP:/i)).toHaveCount(0);
    await expect(page.getByText(/^Razorpay:/i)).toHaveCount(0);
    await assertNoOverflow(page);

    // Verify newly seeded multi-image canvas artwork renders and switches thumbnails
    await page.goto('/product/coastal-horizon-tranquility-canvas');
    await expect(
      page.getByRole('heading', { name: 'Coastal Horizon Tranquility Canvas' })
    ).toBeVisible();
    await assertVisibleImagesLoaded(page);
    const thumbButtons = page.locator('button').filter({
      has: page.locator('img[alt*="Coastal Horizon"]'),
    });
    if ((await thumbButtons.count()) >= 2) {
      await thumbButtons.nth(1).click();
      await assertVisibleImagesLoaded(page);
    }
    await assertNoOverflow(page);

    // Ensure clean cart before adding item so repeated test runs never hit variant stock cap
    const apiBase = process.env.E2E_API_URL || 'http://localhost:5000/api/v1';
    const localToken = await page.evaluate(() => window.localStorage.getItem('story_art_access_token'));
    expect(localToken).toBeNull();
    const token = await page.evaluate(() => window.sessionStorage.getItem('story_art_access_token'));
    if (token) {
      await page.request.delete(`${apiBase}/cart`, {
        headers: { Authorization: `Bearer ${token}` },
      });
    }

    // Add coastal canvas product to bag and verify Razorpay GPay/UPI/Card/NetBanking/Wallet options on Checkout Step 3
    await page.getByRole('button', { name: /Add to Bag/i }).first().click();
    await expect(page.getByRole('heading', { name: /Your Gallery Bag/i })).toBeVisible();
    await page
      .getByRole('complementary', { name: 'Shopping Bag' })
      .getByRole('link', { name: /Checkout/i })
      .click();
    await page.waitForURL(/\/checkout/);
    await page.getByRole('button', { name: /Continue to Delivery/i }).click();
    await page.getByPlaceholder('Full Name *').fill('Ananya Deshmukh');
    await page.getByPlaceholder('Phone Number *').fill('9820011223');
    await page.getByPlaceholder('Street / House / Gallery Address Line 1 *').fill('42 Carter Road');

    // Verify cascading State -> City dropdown behavior (Gujarat -> Surat) & mandatory 6-digit PIN code
    await selectDropdownOption(page, /State \*/i, /Search state or UT/i, 'Gujarat');
    await expect(page.getByRole('combobox', { name: /City \*/i })).toContainText('Select City *');
    await selectDropdownOption(page, /City \*/i, /Search city in Gujarat/i, 'Surat');
    await page.getByPlaceholder('PIN Code *').fill('3950');
    await expect(page.getByText(/Enter 6-digit mandatory PIN code \(4\/6\)/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Continue to Payment/i })).toBeDisabled();

    // Switch back to Maharashtra -> Mumbai with valid 6-digit mandatory PIN code
    await selectDropdownOption(page, /State \*/i, /Search state or UT/i, 'Maharashtra');
    await selectDropdownOption(page, /City \*/i, /Search city in Maharashtra/i, 'Mumbai');
    await page.getByPlaceholder('PIN Code *').fill('400050');
    await page.getByRole('button', { name: /Continue to Payment/i }).click();

    await expect(page.getByRole('tab', { name: /Google Pay \(GPay\) \/ UPI/i })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Credit \/ Debit Cards/i })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Net Banking/i })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Wallets & Pay Later/i })).toBeVisible();

    // Test Google Pay UPI ID flow + quick handle
    await page.getByRole('tab', { name: /Google Pay \(GPay\) \/ UPI/i }).click();
    await page.getByLabel('Enter UPI ID').fill('meera');
    await page.getByRole('button', { name: '@okaxis', exact: true }).click();
    await expect(page.getByLabel('Enter UPI ID')).toHaveValue('meera@okaxis');

    // Test Credit/Debit Card inputs render cleanly when Card tab is chosen
    await page.getByRole('tab', { name: /Credit \/ Debit Cards/i }).click();
    await expect(page.getByLabel('Card Number')).toBeVisible();
    await expect(page.getByLabel('Name on Card')).toBeVisible();
    await expect(page.getByLabel('Card Expiry')).toBeVisible();
    await expect(page.getByLabel('Card CVV')).toBeVisible();
    await assertNoOverflow(page);

    if (token) {
      await page.request.delete(`${apiBase}/cart`, {
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  });

  test('Super Admin logs in and verifies Admin Dashboard, Products & Orders', async ({
    page,
  }) => {
    await page.goto('/login');
    await page
      .getByLabel(/Email Address, Mobile Number, or Login ID/i)
      .fill(process.env.E2E_ADMIN_LOGIN_ID || 'admin@storyart.gallery');
    await page
      .getByPlaceholder('••••••••')
      .fill(process.env.E2E_ADMIN_PASSWORD || 'StoryArtAdmin!2026');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/admin\/dashboard/);

    await expect(page.getByText(/Total Revenue/i)).toBeVisible();
    await expect(page.getByText(/Media: MongoDB Atlas/i)).toHaveCount(0);
    await expect(page.getByText(/Shiprocket:/i)).toHaveCount(0);
    await expect(page.getByText(/Email OTP:/i)).toHaveCount(0);
    await expect(page.getByText(/SMS OTP:/i)).toHaveCount(0);
    await expect(page.getByText(/^Razorpay:/i)).toHaveCount(0);
    const viewportWidth = page.viewportSize()?.width ?? 1440;
    if (viewportWidth < 1024) {
      const mobileAdminNav = page.getByRole('navigation', { name: 'Mobile admin app navigation' });
      await expect(mobileAdminNav).toBeVisible();
      await expect(mobileAdminNav.getByRole('link', { name: 'Overview' })).toBeVisible();
      await expect(mobileAdminNav.getByRole('link', { name: 'Orders' })).toBeVisible();
    } else {
      const sidebarLogo = page.getByRole('link', { name: 'Story Art Admin home' });
      const collapseBtn = page.getByRole('button', { name: 'Collapse sidebar' });
      await expect(sidebarLogo).toBeVisible();
      await expect(collapseBtn).toBeVisible();
      const logoBox = await sidebarLogo.boundingBox();
      const btnBox = await collapseBtn.boundingBox();
      expect(logoBox).toBeTruthy();
      expect(btnBox).toBeTruthy();
      if (logoBox && btnBox) {
        expect(logoBox.x + logoBox.width).toBeLessThanOrEqual(btnBox.x - 8);
      }
      await collapseBtn.click();
      const expandBtn = page.getByRole('button', { name: 'Expand sidebar' });
      await expect(expandBtn).toBeVisible();
      await expandBtn.click();
      await expect(collapseBtn).toBeVisible();
    }
    const salesTrend = page.getByRole('heading', { name: 'Sales Trend' }).locator('xpath=..');
    await expect(salesTrend).toBeVisible();
    const chart = salesTrend.locator('.h-56');
    if (await chart.count()) {
      const barStyles = await chart
        .locator('div[style*="height:"]')
        .evaluateAll((bars) => bars.map((bar) => bar.getAttribute('style') || ''));
      expect(barStyles.length).toBeGreaterThan(0);
      expect(barStyles.every((style) => /height:\s*\d+(?:\.\d+)?px/.test(style))).toBe(true);
    } else {
      await expect(salesTrend.getByText('No orders recorded in this period.')).toBeVisible();
    }
    await assertNoOverflow(page);

    const canvasProductsResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes('/api/v1/admin/products?') &&
        new URL(response.url()).searchParams.get('canvasOnly') === 'true'
    );
    await page.goto('/admin/products');
    const canvasProductsResponse = await canvasProductsResponsePromise;
    expect(canvasProductsResponse.ok()).toBe(true);
    const canvasProductsPayload = (await canvasProductsResponse.json()) as {
      data: Array<{
        productType: string;
        materials: string[];
        tags: string[];
      }>;
    };
    expect(canvasProductsPayload.data.length).toBeGreaterThan(0);
    expect(
      canvasProductsPayload.data.every(
        (product) =>
          product.productType === 'physical' &&
          (product.materials.some((material) => /canvas/i.test(material)) ||
            product.tags.some((tag) => /canvas/i.test(tag)))
      )
    ).toBe(true);
    await expect(page.getByPlaceholder('Search products by title or SKU...')).toBeVisible();
    await expect(page.getByRole('button', { name: /Add Product/i })).toBeVisible();
    await assertNoOverflow(page);

    const canvasCategoriesResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes('/api/v1/admin/categories?') &&
        new URL(response.url()).searchParams.get('canvasOnly') === 'true'
    );
    await page.goto('/admin/categories');
    const canvasCategoriesResponse = await canvasCategoriesResponsePromise;
    expect(canvasCategoriesResponse.ok()).toBe(true);
    const canvasCategoriesPayload = (await canvasCategoriesResponse.json()) as {
      data: Array<{ slug: string }>;
    };
    expect(canvasCategoriesPayload.data.length).toBeGreaterThan(0);
    expect(canvasCategoriesPayload.data.every((category) => !/frame|digital|template/i.test(category.slug))).toBe(
      true
    );

    await page.goto('/admin/orders');
    await expect(page.getByPlaceholder('Search order number or customer email...')).toBeVisible();
    await expect(page.getByText('Update Fulfillment Status')).toBeVisible();

    const viewport = page.viewportSize();
    if (viewport && viewport.width >= 640) {
      const ordersHeader = page
        .locator('div:has(> span:text-is("Image")):has(> span:text-is("Fulfillment"))')
        .first();
      await expect(ordersHeader).toBeVisible();
      const headerTexts = await ordersHeader.locator('> span').allInnerTexts();
      expect(headerTexts.slice(0, 5)).toEqual(['Order', 'Image', 'Total', 'Payment', 'Fulfillment']);
    }

    const firstOrderThumb = page.locator('button img:visible').first();
    if (await firstOrderThumb.count()) {
      await expect(firstOrderThumb).toBeVisible();
      await assertVisibleImagesLoaded(page);
    }

    // Verify SafeImage automatically heals broken 404 image URLs across Admin Orders
    await page.route('**/api/v1/admin/orders*', async (route) => {
      const response = await route.fetch();
      const json = (await response.json()) as {
        data?: Array<{
          items?: Array<{ image?: string; slug?: string }>;
        }>;
      };
      if (json.data?.[0]?.items?.[0]) {
        json.data[0].items[0].image = '/images/non-existent-broken-art.jpg';
        json.data[0].items[0].slug = 'majestic-mountain-broken';
      }
      await route.fulfill({ response, json });
    });
    await page.reload();
    await expect(page.locator('button img:visible').first()).toBeVisible();
    await assertVisibleImagesLoaded(page);
    await page.unroute('**/api/v1/admin/orders*');

    const labelPrintBtn = page.getByRole('button', { name: /Print 4×6 Label/i });
    if (await labelPrintBtn.count()) {
      await expect(labelPrintBtn.first()).toBeVisible();
    }

    const printBillBtn = page.getByRole('button', { name: /Print Bill \/ Invoice/i });
    if (await printBillBtn.count()) {
      await page.emulateMedia({ media: 'print' });
      const adminInvoiceArticle = page.locator('article[aria-label^="Tax Invoice for Order"]');
      await expect(adminInvoiceArticle).toBeVisible();
      await expect(adminInvoiceArticle.getByText(/Order & Fulfillment Status/i)).toBeVisible();
      await expect(adminInvoiceArticle.getByText(/Payment Method/i)).toHaveCount(0);
      await expect(adminInvoiceArticle.getByText(/Payment Status Summary/i)).toHaveCount(0);
      await expect(adminInvoiceArticle.getByText(/Transaction & UPI Ref ID/i)).toHaveCount(0);
      await page.emulateMedia({ media: 'screen' });
    }
    await assertNoOverflow(page);

    await page.goto('/admin/auctions');
    await expect(page.getByRole('button', { name: /Create Canvas Auction/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Bids/i }).first()).toBeVisible();
    const relistButtons = page.getByRole('button', { name: /Relist \(7D\)/i });
    if (await relistButtons.count()) {
      await relistButtons.first().click();
      await expect(page.getByRole('button', { name: /Create Auction/i })).toBeVisible();
    }
    await assertNoOverflow(page);

    await page.goto('/admin/inventory');
    await expect(page.getByLabel(/Show Low-Stock Alerts Only/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Adjust/i }).first()).toBeVisible();
    await assertNoOverflow(page);

    await page.goto('/admin/homepage');
    await expect(page.getByText(/Live Storefront CMS/i)).toBeVisible();
    await expect(page.getByRole('link', { name: /Preview Storefront/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Edit Media & CTA/i }).first()).toBeVisible();
    await assertNoOverflow(page);

    await page.goto('/admin/reports');
    const reportGroup = page.getByRole('group', { name: 'Report categories' });
    await expect(reportGroup).toBeVisible();
    if (viewportWidth < 640) {
      const salesBox = await reportGroup.getByRole('button', { name: 'Sales', exact: true }).boundingBox();
      const revenueBox = await reportGroup.getByRole('button', { name: 'Revenue', exact: true }).boundingBox();
      const auctionsBox = await reportGroup.getByRole('button', { name: 'Auctions', exact: true }).boundingBox();
      expect(salesBox && revenueBox && auctionsBox).toBeTruthy();
      if (salesBox && revenueBox && auctionsBox) {
        expect(Math.abs(salesBox.y - revenueBox.y)).toBeLessThan(2);
        expect(auctionsBox.x).toBeGreaterThan(salesBox.x + salesBox.width);
      }
    }
    await expect(page.getByRole('button', { name: 'Inventory', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export CSV' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Export Excel/i })).toBeVisible();
    await expect(page.getByLabel('Report email recipient')).toBeVisible();
    await page.getByRole('button', { name: 'Inventory', exact: true }).click();
    await expect(page.getByText(/SKU Variants/i)).toBeVisible();
    await assertNoOverflow(page);

    await page.goto('/admin/customers');
    await expect(page.getByRole('button', { name: /Collectors \(/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Contact Inquiries/i })).toBeVisible();
    await page.getByRole('button', { name: /Contact Inquiries/i }).click();
    await assertNoOverflow(page);

    await page.goto('/admin/reviews');
    await expect(page.getByPlaceholder('Search reviews or artwork...')).toBeVisible();
    await assertNoOverflow(page);

    await page.goto('/admin/coupons');
    await expect(page.getByPlaceholder('Code (e.g. ART15)')).toBeVisible();
    await assertNoOverflow(page);

    await page.goto('/admin/payments');
    await expect(page.getByText(/Razorpay Gateway Status:/i)).toHaveCount(0);
    await expect(page.getByText(/TEST MODE/i)).toHaveCount(0);
    const paymentsHeader = page.locator('table thead tr').first();
    if (await paymentsHeader.isVisible()) {
      const colTexts = await paymentsHeader.locator('th').allInnerTexts();
      expect(colTexts).toEqual([
        'Order',
        'Customer',
        'Gateway / Method',
        'Transaction ID',
        'Amount',
        'Status',
        'Date',
      ]);
      await expect(page.locator('table tbody td', { hasText: /^Guest$/i })).toHaveCount(0);
    }
    const paymentThumb = page.locator('img:visible').first();
    if (await paymentThumb.count()) {
      await assertVisibleImagesLoaded(page);
    }
    await assertNoOverflow(page);

    await page.goto('/admin/shipping');
    await assertNoOverflow(page);

    await page.goto('/admin/settings');
    await expect(page.getByRole('heading', { name: /Administrator Email & Password/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Storefront, GST Tax & Shipping Settings/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Save Admin Credentials/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Save Storefront Settings/i })).toBeVisible();
    await assertNoOverflow(page);
    const bottomMoreButton = page
      .getByRole('navigation', { name: 'Mobile admin app navigation' })
      .getByRole('button', { name: 'More' });
    if (await bottomMoreButton.isVisible()) {
      await bottomMoreButton.click();
      const studioSheet = page.getByRole('dialog', { name: 'Studio Menu' });
      await expect(studioSheet).toBeVisible();
      await expect(studioSheet.getByText(/@/)).toHaveCount(0);
      await expect(studioSheet.getByText('Overview & Catalog')).toBeVisible();
      await expect(studioSheet.getByText('Orders & Patrons')).toBeVisible();
      await expect(studioSheet.getByText('Studio & Growth')).toBeVisible();
      await expect(studioSheet.getByRole('link', { name: 'View Storefront' })).toBeVisible();
      await assertNoOverflow(page);
    }
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await page.waitForURL(/\/login/);
  });

  test('Navbar notification button works properly across desktop and mobile', async ({ page }) => {
    await signInAsCollector(page, '/');
    const header = page.locator('header');
    const bellButton = header.getByRole('button', { name: /^Notifications/i });
    await expect(bellButton).toBeVisible();
    await assertNoOverflow(page);

    await bellButton.click();
    const dialog = page.getByRole('dialog', { name: 'Collector notifications' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Notifications' })).toBeVisible();
    await expect(dialog.getByRole('link', { name: /View all activity/i })).toBeVisible();

    const viewportWidth = page.viewportSize()?.width ?? 1440;
    const box = await dialog.boundingBox();
    expect(box).toBeTruthy();
    if (box) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(viewportWidth + 1);
    }
    await assertNoOverflow(page);

    // Opening Search closes the notifications popover cleanly
    await header.getByRole('button', { name: 'Search artworks' }).click();
    await expect(dialog).toBeHidden();
    await expect(header.getByPlaceholder(/Search canvas art, abstract prints/i)).toBeVisible();

    // Re-open and dismiss with Escape
    await bellButton.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    // Navigating via navbar never renders the floating reload-logo badge over the header
    await expect(page.locator('[aria-label="Loading view"]')).toHaveCount(0);
    const navShopLink =
      viewportWidth >= 1024
        ? header.getByRole('link', { name: 'Shop', exact: true })
        : page.getByRole('navigation', { name: 'Mobile app navigation' }).getByRole('link', { name: 'Shop' });
    await navShopLink.click();
    await expect(page.locator('[aria-label="Loading view"]')).toHaveCount(0);
    await page.waitForURL(/\/shop/);
  });

  test('Fresh on canvas section displays canvas paintings, interactive tabs, and panoramic showcase', async ({
    page,
  }) => {
    await signInAsCollector(page, '/');
    const freshSection = page.locator('#fresh-on-canvas');
    await freshSection.scrollIntoViewIfNeeded();

    const tabs = freshSection.getByRole('tablist', { name: 'Filter fresh studio releases' });
    await expect(tabs).toBeVisible();
    await expect(freshSection.getByRole('tab', { name: /All Releases/i })).toBeVisible();
    await expect(freshSection.getByRole('tab', { name: /Canvas Artworks/i })).toBeVisible();
    await expect(freshSection.getByRole('tab', { name: /Roller Blinds/i })).toBeVisible();

    // Switch to Canvas Artworks tab and verify multiple unframed canvas paintings show cleanly
    await freshSection.getByRole('tab', { name: /Canvas Artworks/i }).click();
    await expect(
      freshSection.getByRole('link', { name: /Wildflower Meadow Impasto Canvas/i }).first()
    ).toBeVisible();
    await expect(
      freshSection.getByRole('link', { name: /Tuscan Sunlit Cypress Triptych Canvas/i }).first()
    ).toBeVisible();
    await assertNoOverflow(page);
    await assertVisibleImagesLoaded(page);
  });

  test('New collector completes multi-step OTP verification, sets password, and signs in with mobile number', async ({
    page,
  }) => {
    const suffix = `${Date.now()}${Math.floor(100 + Math.random() * 899)}`;
    const uniqueEmail = `patron.${suffix}@storyart.gallery`;
    const uniqueTenDigits = `98${suffix.slice(-8)}`;
    const otpPassword = 'PatronPass!2026';

    await page.goto('/register');
    await expect(page.getByRole('heading', { name: /Create Collector Account/i })).toBeVisible();
    await assertNoOverflow(page);

    await page.getByLabel(/Full Name/i).fill('Aarav Test Patron');
    await page.getByLabel(/Email Address/i).fill(uniqueEmail);
    await page.getByLabel(/Mobile Number/i).fill(uniqueTenDigits);
    await page.getByRole('button', { name: /Continue to Verification/i }).click();

    await expect(page.getByText(/Verify your email address to receive your 6-digit OTP/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Verify via Email Address/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Verify via Mobile Number/i })).toHaveCount(0);
    await expect(page.getByText(/Recommended/i)).toHaveCount(0);
    await assertNoOverflow(page);

    await page.getByRole('button', { name: /Verify via Email Address/i }).click();
    const otpResponsePromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/auth/register/send-otp') && res.request().method() === 'POST'
    );
    await page.getByRole('button', { name: /^Send OTP$/i }).click();
    const otpResponse = await otpResponsePromise;
    expect(otpResponse.ok()).toBe(true);
    const otpPayload = (await otpResponse.json()) as { data: { devOtpPreview?: string } };
    const code = otpPayload.data.devOtpPreview;
    expect(code).toMatch(/^\d{6}$/);

    await expect(page.getByText(/Enter the 6-digit OTP sent to/i)).toBeVisible();
    await assertNoOverflow(page);
    for (let i = 0; i < 6; i += 1) {
      await page.getByLabel(`OTP digit ${i + 1}`).fill(code![i]);
    }
    await page.getByRole('button', { name: /Verify OTP & Continue/i }).click();

    await expect(page.getByText(/Email Verified/i).first()).toBeVisible();
    await page.getByLabel(/Create Password/i).fill(otpPassword);
    await page.getByLabel(/Confirm Password/i).fill(otpPassword);
    await assertNoOverflow(page);
    await page.getByRole('button', { name: /Complete Registration/i }).click();

    await page.waitForURL(/\/account\/profile/);
    await expect(page.getByText(/Email Verified/i).first()).toBeVisible();

    // Sign out and verify logging back in using Mobile Number + Password
    const logoutPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/auth/logout') && res.request().method() === 'POST'
    );
    await page.locator('button:visible', { hasText: 'Sign Out' }).first().click();
    await logoutPromise;
    await page.waitForURL(/\/login/);
    await expect(page.getByRole('heading', { name: /Collector Sign In/i })).toBeVisible();

    await page.getByLabel(/Email Address, Mobile Number, or Login ID/i).fill(uniqueTenDigits);
    await page.getByLabel(/^Password$/i).fill(otpPassword);
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/account\/profile/);
    await assertNoOverflow(page);

    await page.goto('/account/downloads');
    const shopArtLink = page.getByRole('link', { name: /Shop Canvas Art/i });
    if (await shopArtLink.count()) {
      await expect(shopArtLink.first()).toHaveAttribute('href', '/shop');
    }
    await assertNoOverflow(page);
  });

  test('Product room scale visualizer, share actions, live auction priority, and reset-password guard work cleanly', async ({
    page,
  }) => {
    await signInAsCollector(page, '/');
    const firstProductLink = page
      .getByRole('link', { name: /Terracotta Horizon Impasto Canvas/i })
      .first();
    await expect(firstProductLink).toBeVisible();
    await firstProductLink.click();
    await page.waitForURL(/\/product\/.+/);

    await expect(page.getByText(/Room Scale Preview/i)).toBeVisible();
    await expect(page.getByText(/Scaled proportionally above an 84/i)).toBeVisible();
    await page.getByRole('button', { name: /Preview on Sage Plaster wall/i }).click();
    await expect(page.getByRole('button', { name: /Share Link/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Share on WhatsApp/i })).toBeVisible();
    await assertNoOverflow(page);
    await assertVisibleImagesLoaded(page);

    await page.goto('/reset-password');
    await expect(page.getByText(/Reset token missing or expired\./i)).toBeVisible();
    await expect(page.getByRole('link', { name: /request a new password reset link/i })).toHaveAttribute(
      'href',
      '/forgot-password'
    );
    await assertNoOverflow(page);

    await page.goto('/auction');
    await expect(page.getByRole('heading', { name: /Canvas Live Auction/i })).toBeVisible();
    await assertNoOverflow(page);
    const viewLotLinks = page.locator('a[href^="/auction/"]');
    if (await viewLotLinks.count()) {
      await viewLotLinks.first().click();
      await page.waitForURL(/\/auction\/.+/);
      await expect(page.getByRole('button', { name: /Share Link/i })).toBeVisible();
      await expect(page.getByRole('button', { name: /Share on WhatsApp/i })).toBeVisible();
      await assertNoOverflow(page);
    }
  });

  test('Protected admin & account redirects show branded Story Art icon loader and complete quickly', async ({
    page,
  }) => {
    await page.goto('/admin');
    await page.waitForURL(/\/admin\/login/);
    await expect(page.getByRole('heading', { name: /Administrator Sign In/i })).toBeVisible();

    await page.context().addCookies([
      {
        name: 'story_art_session_access',
        value: 'pending-verification-cookie',
        url: new URL(page.url()).origin,
      },
    ]);

    let releaseSession = () => {};
    const sessionGate = new Promise<void>((resolve) => {
      releaseSession = resolve;
    });
    await page.route('**/api/v1/auth/session', async (route) => {
      await sessionGate;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          message: 'OK',
          data: { authenticated: false, user: null, hasRefreshCookie: false },
        }),
      });
    });

    await page.goto('/admin', { waitUntil: 'domcontentloaded' });
    const studioStatus = page.getByRole('status');
    await expect(studioStatus).toBeVisible();
    await expect(studioStatus.locator('img[alt="STORY ART"]')).toBeVisible();
    await expect(studioStatus.locator('p, a, button')).toHaveCount(0);
    await expect(page.locator('header')).toHaveCount(0);
    await expect(page.locator('footer')).toHaveCount(0);
    await assertNoOverflow(page);

    releaseSession();
    await page.waitForURL(/\/admin\/login/);
    await expect(page.getByRole('heading', { name: /Administrator Sign In/i })).toBeVisible();
    await assertNoOverflow(page);

    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await page.context().addCookies([
      {
        name: 'story_art_session_access',
        value: 'pending-verification-cookie',
        url: new URL(page.url()).origin,
      },
    ]);
    let releaseAccountSession = () => {};
    const accountSessionGate = new Promise<void>((resolve) => {
      releaseAccountSession = resolve;
    });
    await page.route('**/api/v1/auth/session', async (route) => {
      await accountSessionGate;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          message: 'OK',
          data: { authenticated: false, user: null, hasRefreshCookie: false },
        }),
      });
    });
    await page.goto('/account', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('status').locator('img[alt="STORY ART"]')).toBeVisible();
    await expect(page.locator('header')).toHaveCount(0);
    await expect(page.locator('footer')).toHaveCount(0);
    releaseAccountSession();
    await page.waitForURL(/\/login/);
    await expect(page.getByRole('heading', { name: /Collector Sign In/i })).toBeVisible();
    await assertNoOverflow(page);
  });

  test('Footer & Admin button appear only on landing pages, newsletter notifies concierge, and forgot-password OTP reset succeeds', async ({
    page,
  }) => {
    await signInAsCollector(page, '/');
    await expect(page.getByRole('heading', { name: /A little art in your inbox/i })).toHaveCount(0);
    await expect(page.locator('footer')).toHaveCount(1);
    await expect(
      page.locator('footer').getByRole('link', { name: /Admin Login|Admin Dashboard/i })
    ).toBeVisible();
    await expect(page.getByRole('link', { name: /Admin Login|Admin Dashboard/i })).toHaveCount(1);

    const subscribePromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/newsletter') && res.request().method() === 'POST'
    );
    await page
      .locator('footer input[placeholder="Your email address"]')
      .fill(`landing.lead.${Date.now()}@example.com`);
    await page.locator('footer form button[type="submit"]').click();
    const subscribeRes = await subscribePromise;
    expect(subscribeRes.ok()).toBe(true);

    await page.goto('/landing');
    await expect(page.locator('footer')).toHaveCount(1);
    await expect(
      page.locator('footer').getByRole('link', { name: /Admin Login|Admin Dashboard/i })
    ).toBeVisible();

    for (const nonLandingRoute of [
      '/shop',
      '/shop?category=roller-blinds',
      '/collections',
      '/auction',
    ]) {
      await page.goto(nonLandingRoute);
      await expect(page.locator('footer')).toHaveCount(0);
      await expect(page.getByRole('link', { name: /Admin Login|Admin Dashboard/i })).toHaveCount(0);
      await assertNoOverflow(page);
    }

    // Sign out before verifying unauthenticated Forgot Password recovery flow
    await page.goto('/account/profile');
    await page.locator('button:visible', { hasText: 'Sign Out' }).first().click();
    await page.waitForURL(/\/login/);

    // Create an isolated test collector account via a separate request context so the browser stays logged out
    const apiBase = process.env.E2E_API_URL || 'http://127.0.0.1:5059/api/v1';
    const resetEmail = `reset.flow.${Date.now()}.${Math.floor(Math.random() * 1000)}@storyart.gallery`;
    const uniqueMobile = `9${Math.floor(100000000 + Math.random() * 899999999)}`;
    const isolatedApi = await playwrightRequest.newContext();
    try {
      const sendRegOtpRes = await isolatedApi.post(`${apiBase}/auth/register/send-otp`, {
        data: { name: 'Recovery Tester', email: resetEmail, mobile: uniqueMobile, channel: 'email' },
      });
      expect(sendRegOtpRes.ok()).toBe(true);
      const sendRegOtpBody = (await sendRegOtpRes.json()) as {
        data: { verificationId: string; devOtpPreview: string };
      };

      const verifyRegOtpRes = await isolatedApi.post(`${apiBase}/auth/register/verify-otp`, {
        data: {
          verificationId: sendRegOtpBody.data.verificationId,
          otp: sendRegOtpBody.data.devOtpPreview,
        },
      });
      expect(verifyRegOtpRes.ok()).toBe(true);
      const verifyRegOtpBody = (await verifyRegOtpRes.json()) as {
        data: { completionToken: string };
      };

      const completeRegRes = await isolatedApi.post(`${apiBase}/auth/register/complete`, {
        data: {
          verificationId: sendRegOtpBody.data.verificationId,
          completionToken: verifyRegOtpBody.data.completionToken,
          password: 'OldPassword!2026',
          confirmPassword: 'OldPassword!2026',
        },
      });
      expect(completeRegRes.status()).toBe(201);
    } finally {
      await isolatedApi.dispose();
    }

    await page.goto('/admin/login');
    await page.getByRole('link', { name: /Forgot password\?/i }).click();
    await page.waitForURL(/\/forgot-password\?from=admin/);
    await expect(page.getByRole('link', { name: /Return to Admin Sign In/i })).toBeVisible();

    await page.goto('/login');
    await page.getByRole('link', { name: /Forgot password\?/i }).click();
    await page.waitForURL(/\/forgot-password/);

    // Verify all 3 rows (Email, OTP, Password) are editable together in one step
    await expect(page.locator('#forgot-email')).toBeVisible();
    await expect(page.locator('#recovery-otp')).toBeVisible();
    await expect(page.locator('#forgot-new-password')).toBeVisible();
    await expect(page.locator('#forgot-confirm-password')).toBeVisible();
    await assertNoOverflow(page);

    const forgotPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/auth/forgot-password') && res.request().method() === 'POST'
    );
    await page.locator('#forgot-email').fill(resetEmail);
    await page.getByRole('button', { name: /^Send OTP$/i }).click();
    const forgotRes = await forgotPromise;
    expect(forgotRes.ok()).toBe(true);
    const forgotBody = (await forgotRes.json()) as { data?: { devOtpPreview?: string } };
    const otp = forgotBody.data?.devOtpPreview;
    expect(otp).toMatch(/^\d{6}$/);

    await expect(page.getByText(/6-digit OTP sent to/i)).toBeVisible();
    await page.locator('#recovery-otp').fill(otp!);
    await page.locator('#forgot-new-password').fill('ResetPass!2026');
    await page.locator('#forgot-confirm-password').fill('ResetPass!2026');
    await assertNoOverflow(page);

    const resetPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/auth/reset-password') && res.request().method() === 'POST'
    );
    await page.getByRole('button', { name: /^Reset Password$/i }).click();
    const resetRes = await resetPromise;
    expect(resetRes.ok()).toBe(true);

    await page.waitForURL(/\/login\?reset=1/);
    await expect(
      page.getByText(/Password updated successfully\. Sign in below with your new password\./i)
    ).toBeVisible();

    await page.getByLabel(/Email Address, Mobile Number, or Login ID/i).fill(resetEmail);
    await page.getByLabel(/^Password$/i).fill('ResetPass!2026');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/account\/profile/);
    await assertNoOverflow(page);
  });
});
