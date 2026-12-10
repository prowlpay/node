# @prowlpay/node

Node.js client for the ProwlPay `/v1` API. It uses the built-in `fetch` and has no runtime dependencies. Node.js 18 or newer is required.

> This package is a source scaffold and is not published to npm yet.

## Install

When published:

```sh
npm install @prowlpay/node
```

For local development, use `npm install ../prowlpay-node` from your application.

## Quick start

```js
import ProwlPay from "@prowlpay/node";

const prowlpay = new ProwlPay({ apiKey: process.env.PROWLPAY_API_KEY });

const result = await prowlpay.payments.stkPush({
  phone: "254712345678",
  amount: 500,
  reference: "ORDER-1001",
  description: "Order payment",
});

// Keep this provider reference and use it to check the payment later.
const status = await prowlpay.payments.status(result.data.provider_reference);
```

Use a `pwp_test_` key while integrating and a `pwp_live_` key for live payments. Never expose either key in browser code or a public repository. ProwlPay returns a pending result when it accepts an STK request; acceptance does not mean the customer completed payment. Do not automatically retry an uncertain STK request: reconcile its status first.

## Other methods

```js
const intent = await prowlpay.payments.createIntent({
  amount: 1500,
  currency: "KES",
  paymentMethod: "MPESA",
  description: "Order #1042",
  customer: { phone: "254712345678" },
}, "order-1042"); // Optional idempotency key

const transactions = await prowlpay.transactions.list({ page: 1, limit: 20, status: "SUCCESS" });
const link = await prowlpay.links.create({ title: "Invoice 1042", amount: 1500 });
const hooks = await prowlpay.webhooks.list("live");
```

Methods return the decoded API response, including its `data` and `meta` fields. API errors throw `ProwlPayError`, which exposes `status`, `code`, and `body` when the server supplied them. Requests time out after 30 seconds by default; configure `timeout` or set it to `0` to disable the timeout. The client does not automatically retry requests, especially payment writes.

## Verify inbound webhooks

Verify the signature using the exact raw bytes before parsing JSON. In Express, install a raw body parser on the webhook route:

```js
import express from "express";
import { verifyWebhookSignature, isWebhookTimestampFresh } from "@prowlpay/node";

const app = express();
app.post("/webhooks/prowlpay", express.raw({ type: "application/json" }), (req, res) => {
  const signature = req.get("x-prowlpay-signature");
  const timestamp = req.get("x-prowlpay-timestamp");
  if (!verifyWebhookSignature(req.body, signature, process.env.PROWLPAY_WEBHOOK_SECRET)) {
    return res.sendStatus(401);
  }
  if (!isWebhookTimestampFresh(timestamp)) return res.sendStatus(401);

  const event = JSON.parse(req.body.toString("utf8"));
  // Handle event.type (for example payment.success) idempotently.
  return res.sendStatus(200);
});
```

Webhook delivery signatures are `sha256=<hex HMAC-SHA256>` over the raw body. During secret rotation, the request may include `X-ProwlPay-Signature-Previous`; support both configured secrets for the documented overlap period. See the ProwlPay webhook documentation for event payloads and delivery behavior.

## API coverage

The initial client covers STK Push and status, payment intents, transaction listing/details/retry, payment link CRUD, webhook management, and webhook signature verification. It deliberately does not include dashboard administration, payout approval, or credential management. Endpoint access still depends on the API key, scopes, account configuration, and environment.

Default API base: `https://api.prowlpay.co.ke/v1`. For a local API, pass `baseUrl`, for example `http://localhost:3001/v1`.
