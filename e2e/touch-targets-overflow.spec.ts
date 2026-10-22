import { test, expect } from '@playwright/test';

/**
 * Gerçek Tarayıcıda Dokunmatik Hedef Boyutu (≥ 48px) ve Yatay Taşma Testleri (FED-206)
 *
 * jsdom yerine gerçek Chromium/WebKit düzen motorunu kullanarak:
 * - 375px (Telefon), 800px (Tablet), 1280px (Terminal) ekran genişliklerinde
 * - Sayfanın ve elemanların yatayda taşmadığını (horizontal overflow = 0)
 * - Tıklanabilir butonların gerçek piksel boyutunun (boundingBox) en az 48px olduğunu denetler.
 */

test.describe('FED-206 Gerçek Tarayıcı Düzen ve Dokunma Hedefi Doğrulaması', () => {
  test.beforeEach(async ({ page }) => {
    // API çağrılarını mock'layarak uygulamanın offline/stabil açılmasını sağla
    await page.route('**/api/**', async (route) => {
      const url = route.request().url();
      if (url.includes('/application-configuration')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            auth: { grantedPolicies: { 'Shared.Workspaces.Management': true } },
            localization: { currentCulture: { name: 'tr' }, values: {} },
          }),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ totalCount: 0, items: [] }),
        });
      }
    });
  });

  test('375px/800px/1280px genişliklerinde sayfada yatay taşma (horizontal overflow) olmamalıdır', async ({ page }) => {
    await page.goto('/home');
    await page.waitForLoadState('domcontentloaded');

    // 1. documentElement scrollWidth <= window.innerWidth kontrolü
    const overflowEvaluation = await page.evaluate(() => {
      const docWidth = document.documentElement.scrollWidth;
      const winWidth = window.innerWidth;
      const bodyWidth = document.body.scrollWidth;

      // Genişliği viewport'u aşan öğeleri bul
      const elements = Array.from(document.querySelectorAll('*'));
      const overflowing: Array<{ tag: string; cls: string; right: number; winWidth: number }> = [];

      for (const el of elements) {
        const rect = el.getBoundingClientRect();
        // 1 piksel toleransla sağ kenar taşması kontrolü
        if (rect.right > winWidth + 1) {
          overflowing.push({
            tag: el.tagName.toLowerCase(),
            cls: el.className || '',
            right: rect.right,
            winWidth,
          });
        }
      }

      return {
        docWidth,
        bodyWidth,
        winWidth,
        hasDocOverflow: docWidth > winWidth,
        overflowingElementsCount: overflowing.length,
        firstOverflow: overflowing[0] || null,
      };
    });

    expect(
      overflowEvaluation.hasDocOverflow,
      `Yatay taşma tespit edildi! document.scrollWidth: ${overflowEvaluation.docWidth}px > window.innerWidth: ${overflowEvaluation.winWidth}px`
    ).toBe(false);

    expect(
      overflowEvaluation.overflowingElementsCount,
      `Sayfa dışına taşan ${overflowEvaluation.overflowingElementsCount} öğe bulundu: ${JSON.stringify(overflowEvaluation.firstOverflow)}`
    ).toBe(0);
  });

  test('Tüm görünür dokunmatik butonlar gerçek tarayıcıda en az 48px yüksekliğe sahip olmalıdır', async ({ page }) => {
    await page.goto('/home');
    await page.waitForLoadState('domcontentloaded');

    const buttons = page.locator('button:visible, [role="button"]:visible, a:visible');
    const count = await buttons.count();

    expect(count).toBeGreaterThan(0);

    const violations: Array<{ text: string; box: { width: number; height: number } }> = [];

    for (let i = 0; i < count; i++) {
      const btn = buttons.nth(i);
      const box = await btn.boundingBox();

      if (box) {
        // En az 48px yükseklik (dokunmatik hedef asgari kuralı)
        if (box.height < 47.5 || box.width < 47.5) {
          const text = (await btn.innerText()).slice(0, 30);
          violations.push({ text, box });
        }
      }
    }

    expect(
      violations,
      `Gerçek tarayıcıda 48px'ten küçük dokunmatik butonlar bulundu:\n${violations.map((v) => `"${v.text}": ${v.box.width}x${v.box.height}px`).join('\n')}`
    ).toEqual([]);
  });
});
