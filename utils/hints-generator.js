/**
 * AI Hints Generator
 * Generates contextual hints for AI to understand what to do next
 */

/**
 * Overlay notices (toasts) found by layout, not by class names or ARIA:
 * fixed and above content (z-index >= 10) or react-transition-group
 * *-enter/*-appear classes, text 10-300 chars, no controls except a close
 * button. Runs in the page (passed as source to page.evaluate).
 * Keep in sync with findOverlayNotices in pom/apom-tree-converter.js.
 */
function findOverlayNoticesInPage() {
  const out = [];
  if (!document.body) return out;
  const vw = window.innerWidth || 1;
  const vh = window.innerHeight || 1;
  const CONTROL_SEL = 'a[href], button, input, select, textarea, [role="button"], [role="link"], [contenteditable="true"]';
  const CHROME_SEL = 'header, nav, footer, [role="banner"], [role="navigation"], [role="contentinfo"], [role="menu"], [role="listbox"], [role="dialog"]';
  const visible = (el) => {
    if (el.offsetWidth === 0 || el.offsetHeight === 0) return false;
    const st = window.getComputedStyle(el);
    return st.display !== 'none' && st.visibility !== 'hidden' && st.opacity !== '0';
  };
  const noticeText = (el) => (el.innerText || '').replace(/\s*\n\s*/g, '\n').replace(/[ \t]+/g, ' ').trim();
  const isCloseControl = (c) => {
    const t = (c.innerText || c.getAttribute('aria-label') || c.getAttribute('title') || '').trim().toLowerCase();
    return t.length <= 2 || /close|dismiss|закрыть|скрыть/.test(t);
  };
  const qualifies = (el) => {
    if (!visible(el) || el.closest(CHROME_SEL)) return null;
    const r = el.getBoundingClientRect();
    if (r.width > vw * 0.9 && r.height > vh * 0.3) return null;
    const text = noticeText(el);
    if (text.length < 10 || text.length > 300) return null;
    const controls = el.querySelectorAll(CONTROL_SEL);
    if (controls.length > 1) return null;
    if (controls.length === 1 && !isCloseControl(controls[0])) return null;
    return text;
  };
  const all = document.body.getElementsByTagName('*');
  const limit = Math.min(all.length, 6000);
  const fixed = [];
  for (let i = 0; i < limit; i++) {
    const el = all[i];
    if (fixed.some(f => f.contains(el))) continue;
    const cs = window.getComputedStyle(el);
    if (cs.position !== 'fixed') continue;
    const z = parseInt(cs.zIndex, 10);
    if (isNaN(z) || z < 10) continue;
    fixed.push(el);
  }
  for (const f of fixed) {
    const text = qualifies(f);
    if (text) { out.push({ text, el: f }); continue; }
    for (const k of f.querySelectorAll(':scope > *, :scope > * > *')) {
      if (out.some(o => o.el.contains(k))) continue;
      const t = qualifies(k);
      if (t) out.push({ text: t, el: k });
    }
  }
  document.querySelectorAll('[class*="-enter"], [class*="-appear"]').forEach(el => {
    if (out.some(o => o.el.contains(el) || el.contains(o.el))) return;
    const cls = typeof el.className === 'string' ? el.className : '';
    if (!/(^|\s)[\w-]+-(enter|appear)(-active|-done)?(\s|$)/.test(cls)) return;
    const text = qualifies(el);
    if (text) out.push({ text, el });
  });
  return out;
}
const OVERLAY_NOTICES_SRC = findOverlayNoticesInPage.toString();

/**
 * Generate hints after page navigation
 */
export async function generateNavigationHints(page, url) {
  // Wait for SPA frameworks (Angular, React, Vue) to render after navigation
  await new Promise(resolve => setTimeout(resolve, 500));

  return page.evaluate((overlaySrc) => {
    // Helper to get safe class selector (filters Tailwind special chars)
    function getSafeClassSelector(element) {
      if (!element.className || typeof element.className !== 'string') return null;
      const classes = element.className.split(' ')
        .filter(c => c && !/[:\/\[\]]/.test(c))
        .slice(0, 1);
      if (classes.length === 0) return null;
      try {
        return `.${CSS.escape(classes[0])}`;
      } catch (e) {
        return null;
      }
    }

    const hints = {
      pageType: 'unknown',
      availableActions: [],
      keyElements: [],
      suggestedNext: [],
      commonSelectors: {},
    };

    // Extract page heading (h1 first, then common framework title patterns)
    // Helper: check if element is truly visible (not sr-only / visually-hidden)
    function isReallyVisible(el) {
      if (!el || el.offsetWidth === 0) return false;
      if (el.offsetWidth <= 1 && el.offsetHeight <= 1) return false; // sr-only pattern
      const style = getComputedStyle(el);
      if (style.clip === 'rect(1px, 1px, 1px, 1px)' || style.clipPath === 'inset(50%)') return false;
      if (style.visibility === 'hidden' || style.opacity === '0') return false;
      return true;
    }
    const headingCandidates = [
      document.querySelector('h1'),
      document.querySelector('.page-title, [class*="page-title"]'),
      document.querySelector('[class*="page-header"] h1, [class*="page-header"] h2'),
    ];
    for (const el of headingCandidates) {
      if (el && isReallyVisible(el)) {
        hints.heading = el.textContent.trim().substring(0, 100);
        break;
      }
    }

    // Helper: detect login/auth page (broad detection)
    function isLoginPage() {
      // Classic password form
      if (document.querySelector('form input[type="password"]')) return true;
      // Phone/OTP login (input[type="tel"] inside a form with few fields)
      const telInput = document.querySelector('form input[type="tel"]');
      if (telInput) {
        const form = telInput.closest('form');
        if (form && form.querySelectorAll('input:not([type="hidden"])').length <= 3) return true;
      }
      // URL-based detection (/login, /signin, /auth in path)
      if (/\/(login|signin|sign-in|auth|authenticate)(\/|$|\?)/i.test(window.location.pathname)) return true;
      // Class/ID-based detection
      if (document.querySelector('[class*="login-form"], [class*="signin-form"], [class*="auth-form"], [id*="login-form"], [id*="signin-form"]')) return true;
      return false;
    }

    // Detect page type
    if (isLoginPage()) {
      hints.pageType = 'login';
      hints.suggestedNext.push('Fill login credentials and submit');
      hints.commonSelectors.usernameField = 'input[type="email"], input[type="tel"], input[name*="user"], input[name*="email"], input[name*="phone"]';
      hints.commonSelectors.passwordField = 'input[type="password"]';
      hints.commonSelectors.submitButton = 'button[type="submit"], input[type="submit"]';
    } else if (document.querySelector('form') && document.querySelectorAll('form input').length > 3) {
      hints.pageType = 'registration';
      hints.suggestedNext.push('Fill registration form and submit');
    } else if (document.querySelector('[class*="dashboard"], [id*="dashboard"]')) {
      hints.pageType = 'dashboard';
      hints.suggestedNext.push('Navigate to desired section');
    } else if (document.querySelector('form input[type="search"], input[placeholder*="search" i]')) {
      hints.pageType = 'search';
      hints.suggestedNext.push('Enter search query');
    } else if (document.querySelectorAll('article, .post, .product').length > 3) {
      hints.pageType = 'listing';
      hints.suggestedNext.push('Browse items or use filters');
    }

    // Detect auth redirect (landed on login page with returnUrl param)
    const returnUrlPatterns = ['returnUrl', 'return_url', 'redirect', 'redirect_uri', 'next', 'return_to', 'RelayState'];
    const urlParams = new URL(window.location.href).searchParams;
    const returnParam = returnUrlPatterns.find(p => urlParams.has(p));
    if (hints.pageType === 'login' && returnParam) {
      hints.authRedirect = {
        detected: true,
        returnUrl: urlParams.get(returnParam),
      };
      hints.suggestedNext = ['⚠️ Auth redirect detected — complete login first, then navigate to intended page'];
    }

    // Available actions
    const forms = document.querySelectorAll('form');
    if (forms.length > 0) {
      hints.availableActions.push(`submit ${forms.length} form(s)`);
    }

    const buttons = document.querySelectorAll('button, input[type="submit"], input[type="button"]');
    if (buttons.length > 0) {
      hints.availableActions.push(`click ${buttons.length} button(s)`);
    }

    const links = document.querySelectorAll('a[href]');
    if (links.length > 5) {
      hints.availableActions.push(`navigate to ${links.length} links`);
    }

    const inputs = document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]), textarea');
    if (inputs.length > 0) {
      hints.availableActions.push(`fill ${inputs.length} input field(s)`);
    }

    // Key elements
    const mainButton = document.querySelector('button.primary, button[class*="primary"], .btn-primary');
    if (mainButton && mainButton.offsetWidth > 0) {
      hints.keyElements.push({
        type: 'primary-button',
        text: mainButton.textContent.trim(),
        selector: mainButton.id ? `#${CSS.escape(mainButton.id)}` : (getSafeClassSelector(mainButton) || 'button'),
      });
    }

    const alerts = document.querySelectorAll('.alert, [role="alert"], .notification, .message');
    const seenNotices = new Set();
    alerts.forEach(alert => {
      if (alert.offsetWidth > 0) {
        seenNotices.add(alert);
        hints.keyElements.push({
          type: 'notification',
          text: alert.textContent.trim().substring(0, 100),
          selector: getSafeClassSelector(alert) || '[role="alert"]',
        });
      }
    });
    try {
      const findOverlayNotices = (0, eval)('(' + overlaySrc + ')');
      findOverlayNotices().forEach(n => {
        if ([...seenNotices].some(a => a.contains(n.el) || n.el.contains(a))) return;
        hints.keyElements.push({
          type: 'notification',
          text: n.text.substring(0, 100),
          selector: getSafeClassSelector(n.el) || n.el.tagName.toLowerCase(),
        });
      });
    } catch (e) { /* CSP may forbid eval; class-based detection above still works */ }

    return hints;
  }, OVERLAY_NOTICES_SRC);
}

/**
 * Generate hints after click action
 */
export async function generateClickHints(page, selector) {
  // Wait a bit for any DOM changes
  await new Promise(resolve => setTimeout(resolve, 100));

  return page.evaluate((clickedSelector, overlaySrc) => {
    // Helper to get safe class selector (filters Tailwind special chars)
    function getSafeClassSelector(element) {
      if (!element.className || typeof element.className !== 'string') return null;
      const classes = element.className.split(' ')
        .filter(c => c && !/[:\/\[\]]/.test(c))
        .slice(0, 1);
      if (classes.length === 0) return null;
      try {
        return `.${CSS.escape(classes[0])}`;
      } catch (e) {
        return null;
      }
    }

    const hints = {
      pageChanged: false,
      newElements: [],
      modalOpened: false,
      suggestedNext: [],
    };

    // Check for modals — find the topmost visible one
    const modalEls = document.querySelectorAll('[role="dialog"], .modal, [class*="modal"], mat-dialog-container, .cdk-overlay-pane [role="dialog"], [class*="dialog"]');
    const visibleModals = Array.from(modalEls).filter(m => m.offsetWidth > 0 && m.offsetHeight > 0);
    // Deduplicate: skip modals nested inside another visible modal
    const topModals = visibleModals.filter(modal => {
      return !visibleModals.some(other => other !== modal && other.contains(modal));
    });
    // Take only the topmost modal (highest z-index or last in DOM)
    const topModal = topModals.length > 0 ? topModals[topModals.length - 1] : null;
    if (topModal) {
      hints.modalOpened = true;
      // Extract modal title
      const titleEl = topModal.querySelector('h1, h2, h3, .modal-title, [mat-dialog-title], .dialog-title');
      const title = titleEl ? titleEl.textContent.trim().substring(0, 100) : null;
      // Extract body text (excluding title and buttons)
      let bodyText = null;
      const bodyEl = topModal.querySelector('.modal-body, [mat-dialog-content], .dialog-content, .dialog-body');
      if (bodyEl) {
        bodyText = bodyEl.textContent.trim().substring(0, 200);
      } else if (!titleEl) {
        // Fallback: get modal text directly
        bodyText = topModal.textContent.trim().substring(0, 200);
      }
      // Extract action buttons (from footer or dialog-actions, limit to 5)
      const actionButtons = [];
      const actionsContainer = topModal.querySelector('.modal-footer, [mat-dialog-actions], .dialog-actions, .dialog-footer');
      const btnScope = actionsContainer || topModal;
      btnScope.querySelectorAll('button, [mat-button], [mat-raised-button], [mat-flat-button], a[role="button"]').forEach(btn => {
        const text = btn.textContent.trim();
        if (text && text.length < 50 && actionButtons.length < 5) actionButtons.push(text);
      });
      hints.newElements.push({
        type: 'modal',
        selector: getSafeClassSelector(topModal) || '[role="dialog"]',
        title: title,
        text: bodyText,
        actions: actionButtons.length > 0 ? actionButtons : undefined,
      });
      hints.suggestedNext.push('Interact with modal or close it');
    }

    // Check for new alerts/notifications
    const alerts = document.querySelectorAll('.alert, [role="alert"], .notification');
    alerts.forEach(alert => {
      if (alert.offsetWidth > 0) {
        hints.newElements.push({
          type: 'alert',
          text: alert.textContent.trim().substring(0, 100),
          severity: alert.className.includes('error') ? 'error' :
                   alert.className.includes('success') ? 'success' : 'info',
        });
      }
    });
    // Toasts without semantic markup (fixed overlay, *-enter classes)
    try {
      const findOverlayNotices = (0, eval)('(' + overlaySrc + ')');
      findOverlayNotices().forEach(n => {
        if ([...alerts].some(a => a.offsetWidth > 0 && (a.contains(n.el) || n.el.contains(a)))) return;
        const cls = typeof n.el.className === 'string' ? n.el.className : '';
        hints.newElements.push({
          type: 'alert',
          text: n.text.substring(0, 100),
          severity: /error|danger|invalid/i.test(cls + ' ' + n.text.substring(0, 40)) || /ошибк/i.test(n.text) ? 'error'
            : /success|успешно/i.test(cls + ' ' + n.text.substring(0, 40)) ? 'success' : 'info',
        });
      });
    } catch (e) { /* CSP may forbid eval */ }

    // Check for dropdowns, overlays, menus
    const overlaySelectors = [
      '[class*="dropdown"][class*="open"]',
      '[class*="dropdown"][class*="show"]',
      '.cdk-overlay-pane',
      '[role="listbox"]',
      '[role="menu"]',
      '.mat-select-panel',
      '.mat-mdc-select-panel',
      '[class*="overlay"][class*="open"]',
      '.p-dropdown-panel',
      '.ant-dropdown:not(.ant-dropdown-hidden)',
      '[class*="select-options"]',
    ].join(', ');
    const overlayEls = document.querySelectorAll(overlaySelectors);
    // Deduplicate: skip overlays that are children of another matched overlay
    const overlays = Array.from(overlayEls).filter(el => el.offsetWidth > 0 && el.offsetHeight > 0);
    const dedupedOverlays = overlays.filter(overlay => {
      return !overlays.some(other => other !== overlay && other.contains(overlay));
    });
    dedupedOverlays.forEach(overlay => {
      // Determine type: explicit menu roles, or custom select-options pattern (but NOT mat-option-text)
      const isMenu = overlay.matches('[role="menu"]') ||
        overlay.querySelector('[role="menuitem"]') !== null ||
        (overlay.matches('[class*="select-options"]') && !overlay.querySelector('mat-option'));
      const isDropdown = overlay.matches('[role="listbox"]') ||
        overlay.querySelector('mat-option, [role="option"]') !== null;
      const type = isMenu ? 'menu' : 'dropdown';
      // Extract items — use specific selectors to avoid duplicates from nested matches
      let itemEls;
      if (isDropdown) {
        itemEls = overlay.querySelectorAll('mat-option, [role="option"]');
      } else if (isMenu) {
        itemEls = overlay.querySelectorAll('[role="menuitem"], [class*="option-text"]');
      } else {
        itemEls = overlay.querySelectorAll('mat-option, [role="option"], [role="menuitem"], li, .dropdown-item, .p-dropdown-item, .ant-dropdown-menu-item, [class*="option-text"]');
      }
      const items = [];
      const totalCount = itemEls.length;
      itemEls.forEach((item, i) => {
        if (i < 10 && item.textContent.trim()) {
          items.push(item.textContent.trim().substring(0, 80));
        }
      });
      hints.newElements.push({
        type,
        items: items.length > 0 ? items : undefined,
        totalCount: totalCount,
      });
      hints.suggestedNext.push(type === 'menu' ? 'Select menu item' : 'Select option from dropdown');
    });

    // Detect auth redirect after click (session expired, protected route)
    const clickUrl = window.location.href;
    const isLoginLike = document.querySelector('form input[type="password"]')
      || (document.querySelector('form input[type="tel"]') && document.querySelectorAll('form input:not([type="hidden"])').length <= 3)
      || /\/(login|signin|sign-in|auth|authenticate)(\/|$|\?)/i.test(window.location.pathname)
      || document.querySelector('[class*="login-form"], [class*="signin-form"], [class*="auth-form"]');
    if (/[?&](returnUrl|return_url|redirect|redirect_uri|next|return_to)=/i.test(clickUrl) && isLoginLike) {
      hints.authRedirect = true;
      hints.suggestedNext.push('⚠️ Auth redirect — landed on login page. Session may not be established.');
    }

    return hints;
  }, selector, OVERLAY_NOTICES_SRC);
}

/**
 * Generate hints after form submission
 */
export async function generateFormSubmitHints(page) {
  await new Promise(resolve => setTimeout(resolve, 500));

  return page.evaluate(() => {
    // Helper to get safe class selector (filters Tailwind special chars)
    function getSafeClassSelector(element) {
      if (!element.className || typeof element.className !== 'string') return null;
      const classes = element.className.split(' ')
        .filter(c => c && !/[:\/\[\]]/.test(c))
        .slice(0, 1);
      if (classes.length === 0) return null;
      try {
        return `.${CSS.escape(classes[0])}`;
      } catch (e) {
        return null;
      }
    }

    const hints = {
      success: false,
      errors: [],
      redirected: false,
      suggestedNext: [],
    };

    // Check for success indicators
    const successIndicators = document.querySelectorAll(
      '.success, [class*="success"], [role="status"][class*="success"], .alert-success'
    );
    if (successIndicators.length > 0) {
      hints.success = true;
      successIndicators.forEach(el => {
        if (el.offsetWidth > 0) {
          hints.suggestedNext.push(`Success: ${el.textContent.trim().substring(0, 100)}`);
        }
      });
    }

    // Check for errors
    const errorIndicators = document.querySelectorAll(
      '.error, [class*="error"], .alert-error, .alert-danger, [aria-invalid="true"]'
    );
    errorIndicators.forEach(el => {
      if (el.offsetWidth > 0) {
        hints.errors.push({
          text: el.textContent.trim().substring(0, 100),
          selector: getSafeClassSelector(el) || '[aria-invalid="true"]',
        });
      }
    });

    if (hints.errors.length > 0) {
      hints.suggestedNext.push(`Fix ${hints.errors.length} error(s) and retry`);
    }

    return hints;
  });
}

/**
 * Generate hints for getElement results
 */
export function generateElementHints(element, selector) {
  const hints = {
    elementType: element.tagName ? element.tagName.toLowerCase() : 'unknown',
    isInteractive: false,
    suggestedActions: [],
  };

  if (element.tagName) {
    const tag = element.tagName.toLowerCase();

    if (tag === 'button' || tag === 'a') {
      hints.isInteractive = true;
      hints.suggestedActions.push('click');
    }

    if (tag === 'input' || tag === 'textarea') {
      hints.isInteractive = true;
      hints.suggestedActions.push('type text');

      if (element.type === 'checkbox' || element.type === 'radio') {
        hints.suggestedActions = ['click to toggle'];
      }
    }

    if (tag === 'select') {
      hints.isInteractive = true;
      hints.suggestedActions.push('select option');
    }

    if (tag === 'form') {
      hints.suggestedActions.push('fill fields and submit');
      hints.containedInputs = element.querySelectorAll('input, textarea, select').length;
    }
  }

  return hints;
}

/**
 * Generate comprehensive page hints
 */
export async function generatePageHints(page) {
  return page.evaluate(() => {
    const hints = {
      url: window.location.href,
      timestamp: new Date().toISOString(),
      quickStats: {
        forms: document.querySelectorAll('form').length,
        buttons: document.querySelectorAll('button, input[type="submit"]').length,
        inputs: document.querySelectorAll('input:not([type="hidden"]), textarea').length,
        links: document.querySelectorAll('a[href]').length,
      },
      commonPatterns: {},
      warnings: [],
    };

    // Common patterns
    const loginInput = document.querySelector('form input[type="password"]') || document.querySelector('form input[type="tel"]');
    if (loginInput) {
      const form = loginInput.closest('form');
      hints.commonPatterns.loginForm = form && form.id ? `#${form.id}` : 'form';
    }

    const searchInput = document.querySelector('input[type="search"], input[placeholder*="search" i]');
    if (searchInput) {
      hints.commonPatterns.searchInput = searchInput.id ? `#${searchInput.id}` : 'input[type="search"]';
    }

    // Warnings
    if (hints.quickStats.forms > 0 && hints.quickStats.buttons === 0) {
      hints.warnings.push('Forms found but no submit buttons detected');
    }

    const hiddenElements = document.querySelectorAll('[style*="display: none"], [style*="visibility: hidden"], [hidden]');
    if (hiddenElements.length > hints.quickStats.buttons + hints.quickStats.inputs) {
      hints.warnings.push(`Many hidden elements (${hiddenElements.length}) - page may use dynamic content`);
    }

    return hints;
  });
}
