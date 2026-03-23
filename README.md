# Stripe + Brevo Webhook Server

Automaticky odesílá HTML email přes Brevo po úspěšné platbě ve Stripe.

## Jak to funguje

1. Zákazník zaplatí přes Stripe Checkout
2. Stripe pošle webhook na tento server
3. Server ověří podpis a zavolá Brevo API
4. Brevo odešle email podle tvé šablony

## Nasazení na Render.com

### Krok 1: Nahraj na GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/TVOJE-JMENO/stripe-brevo-webhook.git
git push -u origin main
```

### Krok 2: Vytvoř službu na Render

1. Jdi na https://render.com a přihlas se
2. Klikni **New** → **Web Service**
3. Propoj svůj GitHub účet a vyber repozitář `stripe-brevo-webhook`
4. Render automaticky detekuje nastavení z `render.yaml`
5. Klikni **Create Web Service**

### Krok 3: Nastav environment variables

V Render dashboardu → tvá služba → **Environment** → přidej:

| Klíč | Hodnota | Poznámka |
|------|---------|----------|
| `STRIPE_SECRET_KEY` | `sk_live_...` | Ze Stripe Dashboard → Developers → API keys |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` | Získáš v kroku 4 |
| `BREVO_API_KEY` | `xkeysib-...` | Z Brevo → Settings → SMTP & API |
| `BREVO_TEMPLATE_ID` | `1` | ID tvé email šablony v Brevo |
| `SENDER_EMAIL` | `info@nexlio.us` | Odesilatel emailu |
| `SENDER_NAME` | `Nexlio` | Jméno odesilatele |

### Krok 4: Zaregistruj webhook ve Stripe

1. Jdi do Stripe Dashboard → **Developers** → **Webhooks**
2. Klikni **Add endpoint**
3. URL: `https://TVOJE-SLUZBA.onrender.com/webhook`
4. Events: zaškrtni `checkout.session.completed`
5. Ulož a zkopíruj **Signing secret** (`whsec_...`)
6. Vlož ho do Render jako `STRIPE_WEBHOOK_SECRET`

## Testování

Použij Stripe CLI:

```bash
stripe listen --forward-to localhost:3000/webhook
stripe trigger checkout.session.completed
```

Testovací karta: `4242 4242 4242 4242`

## Endpointy

| Metoda | URL | Popis |
|--------|-----|-------|
| GET | `/` | Status serveru |
| GET | `/health` | Health check |
| POST | `/webhook` | Stripe webhook endpoint |

## Brevo šablona — dostupné proměnné

V šabloně použij tyto parametry:

- `{{ params.JMENO }}` — jméno zákazníka
- `{{ params.CASTKA }}` — zaplacená částka
- `{{ params.MENA }}` — měna (CZK, EUR...)
- `{{ params.PRODUKT }}` — název produktu
- `{{ params.DOWNLOAD_LINK }}` — odkaz ke stažení
- `{{ params.DATUM }}` — datum platby
