# Launch checklist

What is still open before (and soon after) Rosseti goes live. Tick items off as they are done.
Owner: **Client** = the shop owner, **Dev** = development.

## 1. AWS account and hosting (must have)

The Terraform setup (Cloudflare in front; Lightsail + SES + S3 backups in Frankfurt; photos on R2) is in
[PR 45](https://github.com/ShpatV/rosseti-ecommerce/pull/45). It can only be applied once the account exists.

- [ ] **Client:** create the AWS account with the shop's own email, phone and card, on the Paid plan.
- [ ] **Client:** add the developer as an admin in IAM Identity Center (no shared root login).
- [ ] **Client:** set up billing alerts (a monthly budget with an email warning).
- [ ] **Client:** request SES production access, so emails can go to any customer and not only to verified addresses.
- [ ] **Client:** send the AWS account ID, the domain name, and who manages its DNS (and access to it).
- [ ] **Client:** confirm the region: Frankfurt (`eu-central-1`).
- [ ] **Dev:** merge PR 45 and apply the Terraform.
- [ ] **Dev:** point the domain at the server, with HTTPS.
- [ ] **Dev:** keep passwords and keys in AWS, never in the repo.
- [ ] **Dev:** turn on daily database backups, and test a restore once.
- [ ] **Dev:** run the migrations, `db:provision` and the first staff account on production.

## 2. Email sending (must have)

Order confirmations, shipping updates and password resets need a real mail service.

- [ ] **Dev:** set `SMTP_URL` to SES once production access is granted.
- [ ] **Client/Dev:** add the SPF, DKIM and DMARC DNS records, so mail does not land in spam.
- [ ] **Dev:** send a test order and a password reset, and check that both emails arrive.

## 3. Sign in with Google

Built in. It stays hidden until these two values are set.

- [ ] **Client:** in [Google Cloud Console](https://console.cloud.google.com/), with the shop's own Google account, create a project named "Rosseti".
- [ ] **Client:** set up the OAuth consent screen: External, app name "Rosseti", the shop logo and support email, and links to the Privacy and Terms pages. Then publish it ("In production").
- [ ] **Client:** create an OAuth client ID of type "Web application", with:
  - Authorised JavaScript origin: `https://<shop domain>`
  - Authorised redirect URI: `https://<shop domain>/api/v1/auth/google/callback`
- [ ] **Client:** send the Client ID and Client secret securely (not by plain email or chat).
- [ ] **Dev:** set `google_client_id` and `google_client_secret` in Terraform (`API_PUBLIC_URL` is set already), then sign in once with a real Google account to check it.

## 4. Real content (must have)

- [ ] **Client:** send the official logo (vector: SVG, AI or PDF). Dev replaces `apps/web/src/components/brand/logo-paths.ts`.
- [ ] **Client:** real products: photos, names in EN/SQ, prices, sizes, colours, stock.
- [ ] **Client:** for each product, a description in EN/SQ, the fabric and care from its label, the fit, and the model's height and size (Admin > Products). The demo texts are only examples.
- [ ] **Client:** set the usual delivery days (Admin > Settings) and the WhatsApp number (Admin > Settings > Shop details). Both stay hidden in the shop until then.
- [ ] **Dev:** remove the demo products and the demo orders.
- [ ] **Client:** shop details in Admin > Settings > Shop details: address, phone, email, business number, opening hours.
- [ ] **Client:** homepage banners and campaign photos (Admin > Homepage), using the sizes shown there.
- [ ] **Client:** chat assistant (Admin > Chat assistant): add the first answers, load `apps/api/data/assistant-questions.csv` under "Teach many questions at once", read the answers and correct them, set the shop's phone in Settings, then switch the chat on.
- [ ] **Client (optional):** Gemini for the chat. With the shop's own Google account, open [Google AI Studio](https://aistudio.google.com/), create a project "Rosseti chat", set up billing (Google asks for a prepayment of at least $5) and create an API key. Send the key securely (not by plain email or chat).
- [ ] **Dev:** set `gemini_api_key` in Terraform, push the secrets, restart the API, switch Gemini on in Admin > Chat assistant, then ask a hard question under "Try it" and check that it says Gemini worked it out.
- [ ] **Client:** real fabrics, garments and prices for custom-made pieces (Admin > Custom made > Fabrics and prices). The ones there now are samples; switch the section off there if it is not ready.
- [ ] **Client:** set the delivery fee, the free-delivery threshold and the low-stock level (Admin > Settings).

## 5. Legal pages (must have)

The pages exist with placeholder text. They can be edited in Admin > Pages (EN and SQ).

- [ ] Privacy policy (incl. cookies) checked against Kosovo data-protection law
- [ ] Terms of sale
- [ ] Returns and exchanges (time limit, condition, who pays return shipping)
- [ ] No returns on custom-made pieces: have the wording in the builder checked, and add it to Terms and Returns
- [ ] Privacy policy: custom-made requests keep body measurements, logos and photos. Decide how long; staff delete closed requests by hand in Admin > Custom made
- [ ] About
- [ ] Size guide with real measurements

## 6. Online card payments (strongly recommended)

Today shoppers pay cash or card on delivery. Orders and payment attempts are already built so that a provider can be plugged in.
Stripe does not appear to accept Kosovo businesses, so the usual route is a local bank gateway.

- [ ] **Client:** ask your own bank (Raiffeisen, ProCredit or TEB) for an e-commerce merchant agreement and a card payment gateway.
- [ ] **Client:** send us the bank's technical documentation and test (sandbox) credentials.
- [ ] **Dev:** integrate the gateway: redirect or hosted payment page, signed callbacks, refunds.
- [ ] **Dev:** test paid, failed and cancelled payments, then go live.

## 7. Recommended soon after launch

- [ ] **Dev:** let shoppers request a return or exchange from their account. Today staff handle returns by hand.
- [ ] **Dev:** two-step sign-in for staff accounts.
- [ ] **Dev:** uptime and error alerts going to the shop owner's phone or email.
- [ ] **Dev:** a load test against the production server.

## 8. Later ideas

- [ ] Reminder emails for abandoned bags (with marketing consent)
- [ ] Newsletter sign-up
- [ ] Gift cards
