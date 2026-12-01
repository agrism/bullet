/**
 * Cloudflare Pages Function: POST /api/contact
 * Verifies honeypot + optional Cloudflare Turnstile token and sends email via Resend REST API.
 * Required env vars in Cloudflare Pages: RESEND_API_KEY, CONTACT_TO
 * Optional env vars: CONTACT_FROM, TURNSTILE_SECRET_KEY
 */

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonResponse({ ok: false, error: 'Nederīgs pieprasījums.' }, 400);
    }

    // Silent drop for bots filling the hidden honeypot field
    if (body.company_website) {
      return jsonResponse({ ok: true });
    }

    const name = String(body.name || '').trim().slice(0, 200);
    const email = String(body.email || '').trim().slice(0, 200);
    const phone = String(body.phone || '').trim().slice(0, 50);
    const topic = String(body.topic || '').trim().slice(0, 120);
    const message = String(body.message || '').trim().slice(0, 2000);
    const consent = Boolean(body.consent);
    const turnstileToken = String(body.turnstileToken || '').trim();

    if (!name || !email || !email.includes('@') || !consent) {
      return jsonResponse({ ok: false, error: 'Lūdzu aizpildiet visus obligātos laukus.' }, 400);
    }

    if (env.TURNSTILE_SECRET_KEY) {
      if (!turnstileToken) {
        return jsonResponse({ ok: false, error: 'Nepieciešama drošības pārbaude.' }, 400);
      }
      const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          secret: env.TURNSTILE_SECRET_KEY,
          response: turnstileToken,
          remoteip: request.headers.get('CF-Connecting-IP') || '',
        }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyData.success) {
        return jsonResponse({ ok: false, error: 'Drošības pārbaude neizdevās.' }, 403);
      }
    }

    if (!env.RESEND_API_KEY || !env.CONTACT_TO) {
      return jsonResponse(
        {
          ok: false,
          error: 'E-pasta nosūtīšana vēl nav konfigurēta. Lūdzu rakstiet uz welcome@bullet.legal.',
        },
        503
      );
    }

    const fromAddress = env.CONTACT_FROM || 'Advokātu birojs BULLET <onboarding@resend.dev>';
    const subject = `Jauna ziņa (${topic || 'Kontakti'}) — ${name}`;
    const textBody = [
      `Vārds, uzvārds: ${name}`,
      `E-pasts: ${email}`,
      `Tālrunis: ${phone || 'Nav norādīts'}`,
      `Temats: ${topic || 'Nav norādīts'}`,
      '',
      'Ziņa:',
      message || '(tukša)',
    ].join('\n');

    const htmlBody = `
      <h2>Jauna ziņa no mājaslapas kontaktformas</h2>
      <p><strong>Vārds, uzvārds:</strong> ${escapeHtml(name)}</p>
      <p><strong>E-pasts:</strong> ${escapeHtml(email)}</p>
      <p><strong>Tālrunis:</strong> ${escapeHtml(phone || 'Nav norādīts')}</p>
      <p><strong>Temats:</strong> ${escapeHtml(topic || 'Nav norādīts')}</p>
      <p><strong>Ziņa:</strong></p>
      <blockquote style="background:#f5f5f5;padding:12px;border-left:4px solid #242166;">
        ${escapeHtml(message || '(tukša)').replace(/\n/g, '<br>')}
      </blockquote>
    `;

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [env.CONTACT_TO],
        reply_to: email,
        subject,
        text: textBody,
        html: htmlBody,
      }),
    });

    if (!resendRes.ok) {
      return jsonResponse({ ok: false, error: 'Neizdevās nosūtīt e-pastu.' }, 502);
    }

    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ ok: false, error: 'Servera kļūda.' }, 500);
  }
}
