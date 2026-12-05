/**
 * Dokunmatik Hedef Boyutu Test Yardımcıları (FED-195)
 * Minimum 48px dokunma hedefi kontrolü ve kırılım simülasyonları
 */

export interface TouchTargetViolation {
  element: HTMLElement;
  tagName: string;
  className: string;
  text: string;
  reason: string;
}

export interface TouchTargetOptions {
  minSize?: number;
  ignoreSelectors?: string[];
}

/**
 * Tailwind sınıfları veya inline stillerden boyutun >= minSize olduğunu doğrular
 */
export function checkTouchTargetCompliance(
  el: HTMLElement,
  minSize: number = 48
): { compliant: boolean; reason: string } {
  // 1. getBoundingClientRect (Eğer layout mocklanmışsa)
  const rect = el.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) {
    if (rect.width < minSize || rect.height < minSize) {
      return {
        compliant: false,
        reason: `getBoundingClientRect ölçüsü yetersiz: ${rect.width}x${rect.height}px (Beklenen: en az ${minSize}px)`,
      };
    }
    return { compliant: true, reason: 'getBoundingClientRect gereksinimi sağlandı' };
  }

  // 2. Inline Style Kontrolü
  const style = el.style;
  const parsePx = (val: string): number | null => {
    if (!val) return null;
    const match = val.match(/^(\d+(\.\d+)?)px$/);
    return match ? parseFloat(match[1]) : null;
  };

  const inlineMinH = parsePx(style.minHeight);
  const inlineH = parsePx(style.height);
  const inlineMinW = parsePx(style.minWidth);
  const inlineW = parsePx(style.width);

  const hasExplicitSmallInlineH = (inlineH !== null && inlineH < minSize) || (inlineMinH !== null && inlineMinH < minSize);
  const hasExplicitSmallInlineW = (inlineW !== null && inlineW < minSize) || (inlineMinW !== null && inlineMinW < minSize);

  if (hasExplicitSmallInlineH || hasExplicitSmallInlineW) {
    return {
      compliant: false,
      reason: `Inline stil boyutu 48px'ten küçük (${style.minHeight || style.height} x ${style.minWidth || style.width})`,
    };
  }

  const hasInlineValidSize =
    (inlineMinH !== null && inlineMinH >= minSize) ||
    (inlineH !== null && inlineH >= minSize);

  if (hasInlineValidSize) {
    return { compliant: true, reason: 'Inline stil gereksinimi sağlandı' };
  }

  // 3. Tailwind / CSS Sınıf Kontrolü
  const cls = el.className || '';

  // Açıkça 48px altı tanımlanmış sınıflar (Negatif kontrol)
  // Örn: h-6 (24px), h-8 (32px), h-9 (36px), h-10 (40px), min-h-[32px], size-8, vb.
  const explicitSmallRegex = /\b(h-(?:4|5|6|7|8|9|10)|w-(?:4|5|6|7|8|9|10)|size-(?:4|5|6|7|8|9|10)|min-h-\[(?:[0-3]\d|4[0-7])px\]|min-w-\[(?:[0-3]\d|4[0-7])px\])\b/;
  if (explicitSmallRegex.test(cls)) {
    // Eğer aynı zamanda min-h-[48px] veya min-h-12 ile ezilmemişse ihlaldir
    const overrideLarge = /\b(min-h-\[(?:4[8-9]|[5-9]\d|\d{3,})px\]|min-h-12|min-h-14|min-h-16)\b/;
    if (!overrideLarge.test(cls)) {
      return {
        compliant: false,
        reason: `Boyutu 48px altında sınırlayan Tailwind sınıfı bulundu: ${cls.match(explicitSmallRegex)?.[0]}`,
      };
    }
  }

  // 48px veya üzeri olduğunu belirten sınıflar
  // h-12 = 48px, h-14 = 56px, h-16 = 64px, h-20 = 80px, min-h-12, min-h-[48px], size-12, vb.
  const compliantClassesRegex = /\b(min-h-\[(?:4[8-9]|[5-9]\d|\d{3,})px\]|min-w-\[(?:4[8-9]|[5-9]\d|\d{3,})px\]|h-12|h-14|h-16|h-20|h-24|min-h-12|min-h-14|min-h-16|size-12|size-14|size-16|touch-tile|pos-action-rail-btn|pos-cart-bar|touch-btn)\b/;
  if (compliantClassesRegex.test(cls)) {
    return { compliant: true, reason: 'Dokunmatik standart sınıfı sağlandı' };
  }

  // Eğer eleman genel bir buton ise ve hiçbir boyut tanımlanmamışsa veya varsayılan küçükse
  const hasHeightClass = /\b(h-\S+|min-h-\S+)\b/.test(cls);
  if (!hasHeightClass && !inlineH && !inlineMinH) {
    return {
      compliant: false,
      reason: 'Butonda minimum 48px yükseklik (min-h-[48px] veya h-12) tanımlanmamış',
    };
  }

  return { compliant: true, reason: 'Standart uyumlu kabul edildi' };
}

/**
 * Operasyonel ekranlarda butonların minimum 48px dokunma hedefini doğrulayan yardımcı
 */
export function assertTouchTargetSizes(
  container: HTMLElement,
  options?: TouchTargetOptions
): void {
  const minSize = options?.minSize ?? 48;
  const violations: TouchTargetViolation[] = [];

  const interactiveElements = container.querySelectorAll<HTMLElement>(
    'button, a, [role="button"], input[type="button"], input[type="submit"]'
  );

  interactiveElements.forEach((el) => {
    // Gizli olan veya aria-hidden olan elemanları atla
    if (el.getAttribute('aria-hidden') === 'true' || el.style.display === 'none') {
      return;
    }
    // Kullanıcının atlamak istediği selectorler
    if (options?.ignoreSelectors?.some((sel) => el.matches(sel))) {
      return;
    }

    const check = checkTouchTargetCompliance(el, minSize);
    if (!check.compliant) {
      violations.push({
        element: el,
        tagName: el.tagName.toLowerCase(),
        className: el.className,
        text: (el.textContent || '').trim().slice(0, 30),
        reason: check.reason,
      });
    }
  });

  if (violations.length > 0) {
    const errorDetails = violations
      .map(
        (v) => `- <${v.tagName}> "${v.text}" (class: "${v.className}"): ${v.reason}`
      )
      .join('\n');
    throw new Error(
      `[TouchTargetViolation] Found ${violations.length} interactive elements failing minimum ${minSize}px touch target requirement:\n${errorDetails}`
    );
  }
}

/**
 * jsdom ekran genişliği simülasyonu
 */
export function setViewportWidth(width: number): void {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: width,
  });
  window.dispatchEvent(new Event('resize'));
}

/**
 * Yatay taşma (Horizontal Overflow) kontrolü (FED-206)
 * Özellikle telefonda (375px/390px) üst bar veya grid elemanlarının viewport dışına taşmasını denetler.
 */
export function assertNoHorizontalOverflow(container: HTMLElement, viewportWidth?: number): void {
  const effectiveWidth = viewportWidth ?? window.innerWidth;

  // 1. Doğrudan konteyner scrollWidth denetimi (eğer mocklanmışsa)
  if (container.scrollWidth > effectiveWidth) {
    throw new Error(
      `[HorizontalOverflowViolation] Container scrollWidth (${container.scrollWidth}px) exceeds viewport width (${effectiveWidth}px) by ${container.scrollWidth - effectiveWidth}px`
    );
  }

  // 2. Inline genişliği veya açık min-width'i viewport'tan büyük olan alt eleman denetimi
  const allElements = container.querySelectorAll<HTMLElement>('*');
  const overflowingElements: Array<{ tag: string; cls: string; width: number }> = [];

  allElements.forEach((el) => {
    const inlineW = parseFloat(el.style.width || '0');
    const inlineMinW = parseFloat(el.style.minWidth || '0');
    const maxSpecifiedWidth = Math.max(inlineW, inlineMinW);

    if (maxSpecifiedWidth > effectiveWidth) {
      overflowingElements.push({
        tag: el.tagName.toLowerCase(),
        cls: el.className,
        width: maxSpecifiedWidth,
      });
    }

    // Açık Tailwind min-w-[...px] veya w-[...px] sınıfları
    const pixelMatch = el.className.match(/\b(?:min-w|w)-\[(\d+)px\]\b/);
    if (pixelMatch) {
      const clsWidth = parseInt(pixelMatch[1], 10);
      if (clsWidth > effectiveWidth) {
        overflowingElements.push({
          tag: el.tagName.toLowerCase(),
          cls: el.className,
          width: clsWidth,
        });
      }
    }
  });

  if (overflowingElements.length > 0) {
    const details = overflowingElements
      .map((e) => `- <${e.tag} class="${e.cls}"> explicitly specifies width ${e.width}px > ${effectiveWidth}px`)
      .join('\n');
    throw new Error(
      `[HorizontalOverflowViolation] Found ${overflowingElements.length} elements exceeding viewport width ${effectiveWidth}px:\n${details}`
    );
  }
}

