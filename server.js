// ============================================================
// STRIPE + BREVO WEBHOOK SERVER
// Automaticky odesila email po uspesne platbe pres Stripe
// ============================================================

const express = require('express');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const axios = require('axios');

const app = express();

// ──────────────────────────────────────────────────────────────
// HEALTH CHECK
// Render pouziva tuto adresu pro overeni, ze server bezi
// ──────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'stripe-brevo-webhook',
    timestamp: new Date().toISOString()
  });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// ──────────────────────────────────────────────────────────────
// STRIPE WEBHOOK ENDPOINT
// Prijima oznameni od Stripe po kazde uspesne platbe
// ──────────────────────────────────────────────────────────────
app.post('/webhook',
  // DULEZITE: Stripe vyzaduje "raw" (neupraveny) body
  express.raw({ type: 'application/json' }),

  async (req, res) => {
    const sig = req.headers['stripe-signature'];

    // 1) Over podpis – je webhook opravdu od Stripe?
    let event;
    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (err) {
      console.error(`[WEBHOOK] Neplatny podpis: ${err.message}`);
      return res.status(400).json({ error: `Webhook Error: ${err.message}` });
    }

    console.log(`[WEBHOOK] Prijat event: ${event.type}`);

    // 2) Zpracuj udalost "platba dokoncena"
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;

      const customerEmail = session.customer_details?.email;
      const customerName = session.customer_details?.name || 'zákazníku';
      const amountTotal = (session.amount_total / 100).toFixed(2);
      const currency = (session.currency || 'czk').toUpperCase();
      const productName = session.metadata?.product_name || 'Produkt';
      const downloadLink = session.metadata?.download_link || '';

      console.log(`[WEBHOOK] Platba od: ${customerEmail} | ${amountTotal} ${currency}`);

      // 3) Odesli email pres Brevo
      if (customerEmail) {
        try {
          const brevoResponse = await axios.post(
            'https://api.brevo.com/v3/smtp/email',
            {
              sender: {
                name: process.env.SENDER_NAME || 'Nexlio',
                email: process.env.SENDER_EMAIL || 'info@nexlio.us'
              },
              to: [{
                email: customerEmail,
                name: customerName
              }],
              templateId: Number(process.env.BREVO_TEMPLATE_ID || 1),
              params: {
                JMENO: customerName,
                CASTKA: amountTotal,
                MENA: currency,
                PRODUKT: productName,
                DOWNLOAD_LINK: downloadLink,
                DATUM: new Date().toLocaleDateString('cs-CZ')
              }
            },
            {
              headers: {
                'api-key': process.env.BREVO_API_KEY,
                'Content-Type': 'application/json'
              }
            }
          );

          console.log(`[EMAIL] Uspesne odeslan na: ${customerEmail} (messageId: ${brevoResponse.data?.messageId || 'n/a'})`);
        } catch (err) {
          console.error(`[EMAIL] Chyba pri odesilani:`, err.response?.data || err.message);
        }
      } else {
        console.warn('[WEBHOOK] Zakaznik nema email, email neodeslan.');
      }
    }

    // 4) Potvrd Stripe, ze webhook byl prijat
    res.json({ received: true });
  }
);

// ──────────────────────────────────────────────────────────────
// SPUSTENI SERVERU
// ──────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;

app.listen(PORT, '0.0.0.0', () => {
  console.log('═══════════════════════════════════════════');
  console.log(' Stripe + Brevo Webhook Server');
  console.log(`  Port:     ${PORT}`);
  console.log(`  Webhook:  POST /webhook`);
  console.log(`  Health:   GET  /health`);
  console.log(`  Sender:   ${process.env.SENDER_NAME || 'Nexlio'} <${process.env.SENDER_EMAIL || 'info@nexlio.us'}>`);
  console.log(`  Template: ${process.env.BREVO_TEMPLATE_ID || 1}`);
  console.log('═══════════════════════════════════════════');
});
