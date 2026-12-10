import { createHmac, timingSafeEqual } from "node:crypto";

const DEFAULT_BASE_URL = "https://api.prowlpay.co.ke/v1";
const DEFAULT_TIMEOUT = 30_000;

export class ProwlPayError extends Error {
  constructor(message, { status = null, code = null, body = null, cause = undefined } = {}) {
    super(message, { cause });
    this.name = "ProwlPayError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

/** Verify X-ProwlPay-Signature against the untouched HTTP request body. */
export function verifyWebhookSignature(payload, signature, secret) {
  if (!signature || !secret || payload == null) return false;
  const raw = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
  const supplied = String(signature).trim().replace(/^sha256=/i, "");
  if (!/^[a-f\d]{64}$/i.test(supplied)) return false;
  const expected = createHmac("sha256", secret).update(raw).digest();
  const actual = Buffer.from(supplied, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Check whether a webhook timestamp falls within a replay-protection window. */
export function isWebhookTimestampFresh(timestamp, { toleranceSeconds = 300, now = Date.now() } = {}) {
  if (!timestamp || !Number.isFinite(toleranceSeconds) || toleranceSeconds < 0) return false;
  const parsed = Date.parse(timestamp);
  return Number.isFinite(parsed) && Math.abs(now - parsed) <= toleranceSeconds * 1000;
}

function queryString(params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const value = search.toString();
  return value ? `?${value}` : "";
}

export class ProwlPay {
  constructor({ apiKey, baseUrl = DEFAULT_BASE_URL, fetch: fetchImpl = globalThis.fetch, timeout = DEFAULT_TIMEOUT } = {}) {
    if (typeof apiKey !== "string" || !apiKey.trim()) throw new TypeError("ProwlPay requires an apiKey");
    if (typeof fetchImpl !== "function") throw new TypeError("ProwlPay requires Node 18+ or a fetch implementation");
    if (!Number.isFinite(timeout) || timeout < 0) throw new TypeError("timeout must be a non-negative number");
    this.apiKey = apiKey;
    this.baseUrl = String(baseUrl).replace(/\/+$/, "");
    this.fetch = fetchImpl;
    this.timeout = timeout;

    this.payments = {
      stkPush: (data) => this.request("/stk-push", { method: "POST", body: data }),
      status: (providerReference) => this.request(`/stk-push/${encodeURIComponent(providerReference)}/status`),
      createIntent: (data, idempotencyKey) => {
        const key = idempotencyKey ?? data.idempotencyKey;
        return this.request("/payment-intents", {
          method: "POST",
          body: { ...data, ...(key ? { idempotencyKey: key } : {}) },
          headers: key ? { "Idempotency-Key": key } : {},
        });
      },
      intent: (id) => this.request(`/payment-intents/${encodeURIComponent(id)}`),
      cancelIntent: (id) => this.request(`/payment-intents/${encodeURIComponent(id)}/cancel`, { method: "POST", body: {} }),
    };

    this.transactions = {
      list: (params = {}) => this.request(`/transactions${queryString(params)}`),
      get: (id) => this.request(`/transactions/${encodeURIComponent(id)}`),
      retry: (id) => this.request(`/transactions/${encodeURIComponent(id)}/retry`, { method: "POST", body: {} }),
    };

    this.links = {
      list: (params = {}) => this.request(`/payment-links${queryString(params)}`),
      get: (id) => this.request(`/payment-links/${encodeURIComponent(id)}`),
      create: (data) => this.request("/payment-links", { method: "POST", body: data }),
      update: (id, data) => this.request(`/payment-links/${encodeURIComponent(id)}`, { method: "PUT", body: data }),
      remove: (id) => this.request(`/payment-links/${encodeURIComponent(id)}`, { method: "DELETE" }),
    };

    this.webhooks = {
      list: (mode) => this.request(`/webhooks${queryString({ mode })}`),
      create: (data) => this.request("/webhooks", { method: "POST", body: data }),
      update: (id, data) => this.request(`/webhooks/${encodeURIComponent(id)}`, { method: "PUT", body: data }),
      remove: (id) => this.request(`/webhooks/${encodeURIComponent(id)}`, { method: "DELETE" }),
      events: () => this.request("/webhooks/events"),
      deliveries: (id, params = {}) => this.request(`/webhooks/${encodeURIComponent(id)}/deliveries${queryString(params)}`),
      retryDelivery: (webhookId, deliveryId) => this.request(`/webhooks/${encodeURIComponent(webhookId)}/deliveries/${encodeURIComponent(deliveryId)}/retry`, { method: "POST", body: {} }),
      rotateSecret: (id) => this.request(`/webhooks/${encodeURIComponent(id)}/rotate-secret`, { method: "POST", body: {} }),
    };
  }

  async request(path, { method = "GET", body, headers = {}, signal } = {}) {
    const controller = this.timeout > 0 || signal ? new AbortController() : null;
    const timer = this.timeout > 0 ? setTimeout(() => controller.abort(), this.timeout) : null;
    if (timer?.unref) timer.unref();
    const abortFromCaller = () => controller?.abort(signal.reason);
    if (signal?.aborted) abortFromCaller();
    else signal?.addEventListener("abort", abortFromCaller, { once: true });
    const requestSignal = controller?.signal || signal;
    let response;
    try {
      response = await this.fetch(`${this.baseUrl}${path}`, {
        method,
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${this.apiKey}`,
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
          ...headers,
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        ...(requestSignal ? { signal: requestSignal } : {}),
      });
    } catch (cause) {
      const timedOut = controller?.signal.aborted && !signal?.aborted;
      throw new ProwlPayError(timedOut ? `ProwlPay request timed out after ${this.timeout}ms` : "Could not reach the ProwlPay API", { cause });
    } finally {
      if (timer) clearTimeout(timer);
      signal?.removeEventListener("abort", abortFromCaller);
    }

    const text = await response.text();
    let data = null;
    if (text) {
      try { data = JSON.parse(text); }
      catch { data = { message: text }; }
    }
    if (!response.ok || data?.success === false) {
      throw new ProwlPayError(data?.message || `ProwlPay request failed (${response.status})`, {
        status: response.status,
        code: data?.code ?? null,
        body: data,
      });
    }
    return data;
  }
}

export default ProwlPay;
