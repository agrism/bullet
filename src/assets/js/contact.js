(() => {
  const FORM_ENDPOINT = '/api/contact';
  const TURNSTILE_SITE_KEY = ''; // Set Turnstile site key here once created in Cloudflare

  const form = document.getElementById('contact-form');
  if (!form) return;

  const submitBtn = document.getElementById('contact-submit');
  const statusEl = document.getElementById('form-status');
  const turnstileWrap = document.getElementById('turnstile-container');
  let turnstileWidgetId = null;

  if (TURNSTILE_SITE_KEY && turnstileWrap) {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.defer = true;
    s.onload = () => {
      if (window.turnstile) {
        turnstileWidgetId = window.turnstile.render(turnstileWrap, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: 'light',
        });
      }
    };
    document.head.appendChild(s);
  }

  function showStatus(type, text) {
    if (!statusEl) return;
    statusEl.className = `form-status form-status--${type}`;
    statusEl.textContent = text;
    statusEl.hidden = false;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (statusEl) statusEl.hidden = true;

    const name = form.elements.name?.value.trim() || '';
    const email = form.elements.email?.value.trim() || '';
    const phone = form.elements.phone?.value.trim() || '';
    const topic = form.elements.topic?.value.trim() || '';
    const message = form.elements.message?.value.trim() || '';
    const consent = Boolean(form.elements.consent?.checked);
    const companyWebsite = form.elements.company_website?.value || '';

    if (!name || !email || !email.includes('@')) {
      showStatus('error', 'Lūdzu aizpildiet vārdu, uzvārdu un derīgu e-pasta adresi.');
      return;
    }
    if (!consent) {
      showStatus('error', 'Lūdzu apstipriniet piekrišanu privātuma politikai.');
      return;
    }

    let turnstileToken = '';
    if (TURNSTILE_SITE_KEY && window.turnstile && turnstileWidgetId !== null) {
      turnstileToken = window.turnstile.getResponse(turnstileWidgetId) || '';
      if (!turnstileToken) {
        showStatus('error', 'Lūdzu pabeidziet drošības pārbaudi.');
        return;
      }
    }

    const originalLabel = submitBtn ? submitBtn.textContent : '';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Nosūta...';
    }

    try {
      const res = await fetch(FORM_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          phone,
          topic,
          message,
          consent,
          company_website: companyWebsite,
          turnstileToken,
          pageUrl: window.location.href,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        showStatus('success', 'Paldies! Jūsu ziņa ir saņemta. Sazināsimies ar jums tuvākajā laikā.');
        form.reset();
      } else {
        showStatus(
          'error',
          data.error ||
            'Neizdevās nosūtīt ziņu. Lūdzu zvaniet +371 27 484 000 vai rakstiet uz welcome@bullet.legal.'
        );
      }
    } catch {
      showStatus(
        'error',
        'Savienojuma kļūda. Lūdzu zvaniet +371 27 484 000 vai rakstiet uz welcome@bullet.legal.'
      );
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
      }
      if (window.turnstile && turnstileWidgetId !== null) {
        window.turnstile.reset(turnstileWidgetId);
      }
    }
  });
})();
