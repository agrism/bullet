(() => {
  const STORAGE_KEY = 'bullet_cookie_consent';
  const GTM_ID = 'GTM-WLX8SJKL';
  const banner = document.getElementById('cookie-banner');
  const acceptBtn = document.getElementById('cookie-accept');
  const declineBtn = document.getElementById('cookie-decline');

  function loadGtm() {
    if (window.__bulletGtmLoaded) return;
    window.__bulletGtmLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
    document.head.appendChild(s);
  }

  let saved = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch {
    saved = null;
  }

  if (saved === 'accepted') {
    loadGtm();
    return;
  }

  if (!saved && banner) {
    banner.hidden = false;
  }

  acceptBtn?.addEventListener('click', () => {
    try {
      localStorage.setItem(STORAGE_KEY, 'accepted');
    } catch {}
    if (banner) banner.hidden = true;
    loadGtm();
  });

  declineBtn?.addEventListener('click', () => {
    try {
      localStorage.setItem(STORAGE_KEY, 'essential');
    } catch {}
    if (banner) banner.hidden = true;
  });
})();
