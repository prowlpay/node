import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
const DEFAULT_BASE_URL = "https://api.prowlpay.co.ke/v1";
export const SANDBOX_BASE_URL = "https://sandbox-api.prowlpay.co.ke/v1";
export class ProwlPayError extends Error {
  constructor(message, { status = null, code = null, body = null, cause } = {}) {
    super(message, { cause }); this.name = "ProwlPayError";
    this.status = status; this.code = code; this.body = body;
  }
}
export function verifyWebhookSignature(payload, signature, secret) {
  if (!signature || !secret || payload == null) return false;
  const raw = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
  const supplied = String(signature).trim().replace(/^sha256=/i, "");
  if (!/^[a-f\d]{64}$/i.test(supplied)) return false;
  const expected = createHmac("sha256", secret).update(raw).digest();
  const actual = Buffer.from(supplied, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
export function isWebhookTimestampFresh(timestamp, { toleranceSeconds = 300, now = Date.now() } = {}) {
  const parsed = Date.parse(timestamp);
  return Number.isFinite(parsed) && Math.abs(now - parsed) <= toleranceSeconds * 1000;
}
const enc = encodeURIComponent;
const qs = (params = {}) => { const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") s.set(k, String(v));
  const q = s.toString(); return q ? `?${q}` : ""; };
const idem = (key) => ({ "Idempotency-Key": key || randomUUID() });
export class ProwlPay {
  constructor({ apiKey, baseUrl = DEFAULT_BASE_URL, fetch: fetchImpl = globalThis.fetch, timeout = 30000 } = {}) {
    if (!apiKey?.trim?.()) throw new TypeError("ProwlPay requires an apiKey");
    if (typeof fetchImpl !== "function") throw new TypeError("Node 18+ or a fetch implementation required");
    this.apiKey = apiKey; this.baseUrl = String(baseUrl).replace(/\/+$/, "");
    this.fetch = fetchImpl; this.timeout = timeout;
    this.payments = {
      stkPush: (data = {}) => this.request(`/stk-push`, { method: "POST", body: data }),
      status: (id) => this.request(`/stk-push/${enc(id)}/status`),
    };
    this.channels = {
      banks: () => this.request(`/payment-channels/banks`),
      list: () => this.request(`/payment-channels`),
      get: (id) => this.request(`/payment-channels/${enc(id)}`),
      create: (data = {}) => this.request(`/payment-channels`, { method: "POST", body: data }),
      update: (id, data = {}) => this.request(`/payment-channels/${enc(id)}`, { method: "PATCH", body: data }),
      favorite: (id) => this.request(`/payment-channels/${enc(id)}/favorite`, { method: "PUT", body: {} }),
      remove: (id) => this.request(`/payment-channels/${enc(id)}`, { method: "DELETE" }),
    };
    this.links = {
      list: (params = {}) => this.request(`/payment-links${qs(params)}`),
      create: (data = {}) => this.request(`/payment-links`, { method: "POST", body: data }),
      get: (id) => this.request(`/payment-links/${enc(id)}`),
      update: (id, data = {}) => this.request(`/payment-links/${enc(id)}`, { method: "PUT", body: data }),
      remove: (id) => this.request(`/payment-links/${enc(id)}`, { method: "DELETE" }),
      analytics: (id) => this.request(`/payment-links/${enc(id)}/analytics`),
      transactions: (id, params = {}) => this.request(`/payment-links/${enc(id)}/transactions${qs(params)}`),
      qr: (id) => this.request(`/payment-links/${enc(id)}/qr`),
    };
    this.invoices = {
      list: (params = {}) => this.request(`/invoices${qs(params)}`),
      create: (data = {}) => this.request(`/invoices`, { method: "POST", body: data }),
      get: (id) => this.request(`/invoices/${enc(id)}`),
      update: (id, data = {}) => this.request(`/invoices/${enc(id)}`, { method: "PUT", body: data }),
      remove: (id) => this.request(`/invoices/${enc(id)}`, { method: "DELETE" }),
      send: (id, data = {}) => this.request(`/invoices/${enc(id)}/send`, { method: "POST", body: data }),
      cancel: (id) => this.request(`/invoices/${enc(id)}/cancel`, { method: "POST", body: {} }),
      markPaid: (id) => this.request(`/invoices/${enc(id)}/mark-paid`, { method: "POST", body: {} }),
    };
    this.payouts = {
      send: (data = {}, idempotencyKey) => this.request(`/transfers`, { method: "POST", body: data, headers: idem(idempotencyKey) }),
      bulk: (data = {}, idempotencyKey) => this.request(`/transfers/bulk`, { method: "POST", body: data, headers: idem(idempotencyKey) }),
      list: (params = {}) => this.request(`/transfers${qs(params)}`),
      status: (id) => this.request(`/transfers/${enc(id)}/status`),
      fees: (params = {}) => this.request(`/transfers/fees${qs(params)}`),
    };
    this.scheduledPayouts = {
      list: () => this.request(`/b2c/scheduled`),
      create: (data = {}) => this.request(`/b2c/scheduled`, { method: "POST", body: data }),
      update: (id, data = {}) => this.request(`/b2c/scheduled/${enc(id)}`, { method: "PUT", body: data }),
      runs: (id) => this.request(`/b2c/scheduled/${enc(id)}/runs`),
      pause: (id) => this.request(`/b2c/scheduled/${enc(id)}/pause`, { method: "POST", body: {} }),
      cancel: (id) => this.request(`/b2c/scheduled/${enc(id)}/cancel`, { method: "POST", body: {} }),
      resume: (id, data = {}) => this.request(`/b2c/scheduled/${enc(id)}/resume`, { method: "POST", body: data }),
    };
    this.contacts = {
      list: (params = {}) => this.request(`/b2c/contacts${qs(params)}`),
      groups: () => this.request(`/b2c/contacts/groups`),
      create: (data = {}) => this.request(`/b2c/contacts`, { method: "POST", body: data }),
      import: (data = {}) => this.request(`/b2c/contacts/import`, { method: "POST", body: data }),
      update: (id, data = {}) => this.request(`/b2c/contacts/${enc(id)}`, { method: "PUT", body: data }),
      remove: (id) => this.request(`/b2c/contacts/${enc(id)}`, { method: "DELETE" }),
    };
    this.wallet = {
      get: (params = {}) => this.request(`/wallet${qs(params)}`),
      b2c: () => this.request(`/wallet/b2c`),
      topup: (data = {}) => this.request(`/wallet/topup`, { method: "POST", body: data }),
      topupStatus: (id) => this.request(`/wallet/topup/status/${enc(id)}`),
      withdraw: (data = {}, idempotencyKey) => this.request(`/wallet/b2c/withdraw`, { method: "POST", body: data, headers: idem(idempotencyKey) }),
    };
    this.transactions = {
      list: (params = {}) => this.request(`/transactions${qs(params)}`),
      get: (id) => this.request(`/transactions/${enc(id)}`),
      stats: () => this.request(`/transactions/stats`),
      retry: (id) => this.request(`/transactions/${enc(id)}/retry`, { method: "POST", body: {} }),
    };
    this.credits = {
      balance: () => this.request(`/credits`),
      usage: (params = {}) => this.request(`/credits/usage${qs(params)}`),
      topup: (data = {}) => this.request(`/credits/topup`, { method: "POST", body: data }),
      topupStatus: (id) => this.request(`/credits/topup/status/${enc(id)}`),
      claimPromo: (data = {}) => this.request(`/credits/promo-code/claim`, { method: "POST", body: data }),
    };
    this.messaging = {
      smsHealth: () => this.request(`/sms/health`),
      sendSms: (data = {}, idempotencyKey) => this.request(`/sms/send`, { method: "POST", body: data, headers: idem(idempotencyKey) }),
      smsMessages: (params = {}) => this.request(`/sms/messages${qs(params)}`),
      whatsappHealth: () => this.request(`/whatsapp/health`),
      sendWhatsapp: (data = {}, idempotencyKey) => this.request(`/whatsapp/messages`, { method: "POST", body: data, headers: idem(idempotencyKey) }),
    };
    this.webhooks = {
      list: (params = {}) => this.request(`/webhooks${qs(params)}`),
      create: (data = {}) => this.request(`/webhooks`, { method: "POST", body: data }),
      update: (id, data = {}) => this.request(`/webhooks/${enc(id)}`, { method: "PUT", body: data }),
      remove: (id) => this.request(`/webhooks/${enc(id)}`, { method: "DELETE" }),
      events: () => this.request(`/webhooks/events`),
      deliveries: (id, params = {}) => this.request(`/webhooks/${enc(id)}/deliveries${qs(params)}`),
      retryDelivery: (id, id2) => this.request(`/webhooks/${enc(id)}/deliveries/${enc(id2)}/retry`, { method: "POST", body: {} }),
      rotateSecret: (id) => this.request(`/webhooks/${enc(id)}/rotate-secret`, { method: "POST", body: {} }),
    };
    this.apiKeys = {
      list: () => this.request(`/keys`),
    };
  }
  async request(path, { method = "GET", body, headers = {} } = {}) {
    const controller = this.timeout > 0 ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), this.timeout) : null;
    let response;
    try {
      response = await this.fetch(`${this.baseUrl}${path}`, { method,
        headers: { Accept: "application/json", Authorization: `Bearer ${this.apiKey}`,
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...headers },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        ...(controller ? { signal: controller.signal } : {}) });
    } catch (cause) {
      throw new ProwlPayError(controller?.signal.aborted ? `ProwlPay request timed out after ${this.timeout}ms` : "Could not reach the ProwlPay API", { cause });
    } finally { if (timer) clearTimeout(timer); }
    const text = await response.text(); let data = null;
    if (text) { try { data = JSON.parse(text); } catch { data = { message: text }; } }
    if (!response.ok || data?.success === false)
      throw new ProwlPayError(data?.message || `ProwlPay request failed (${response.status})`,
        { status: response.status, code: data?.code ?? null, body: data });
    return data;
  }
}
export default ProwlPay;
