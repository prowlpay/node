export interface ProwlPayOptions {
  /** Secret pwp_live_ or pwp_test_ key. Keep this on your server. */
  apiKey: string;
  /** API origin, without /v1. Defaults to https://api.prowlpay.co.ke/v1. */
  baseUrl?: string;
  /** Fetch-compatible implementation. Defaults to globalThis.fetch. */
  fetch?: typeof globalThis.fetch;
  /** Per-request timeout in milliseconds. Set to 0 to disable. Defaults to 30000. */
  timeout?: number;
}

export interface StkPushRequest {
  phone: string;
  amount: number;
  reference: string;
  description?: string;
  paymentChannelId?: string;
}

export interface PaymentIntentRequest {
  amount: number;
  currency?: string;
  paymentMethod?: string;
  description?: string;
  customer?: { email?: string; name?: string; phone?: string };
  metadata?: Record<string, unknown>;
  idempotencyKey?: string;
}

export interface PaymentLinkRequest {
  title: string;
  description?: string;
  amount?: number;
  currency?: string;
  redirectUrl?: string;
  expiresAt?: string;
  paymentMethod?: "MPESA" | "CARD";
  cardOption?: "MPESA_ONLY" | "CARD_ONLY" | "BOTH";
  paymentChannelId?: string;
  isTest?: boolean;
}

export interface WebhookRequest {
  url: string;
  events: string[];
  mode?: "test" | "live";
}

export interface PageParams {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
  [key: string]: string | number | boolean | undefined;
}

export declare class ProwlPayError extends Error {
  status: number | null;
  code: string | null;
  body: unknown;
}

export declare function verifyWebhookSignature(payload: string | Uint8Array, signature: string, secret: string): boolean;
export declare function isWebhookTimestampFresh(timestamp: string, options?: { toleranceSeconds?: number; now?: number }): boolean;

export declare class ProwlPay {
  constructor(options: ProwlPayOptions);
  request(path: string, options?: { method?: string; body?: unknown; headers?: Record<string, string>; signal?: AbortSignal }): Promise<any>;
  payments: {
    stkPush(data: StkPushRequest): Promise<any>;
    status(providerReference: string): Promise<any>;
    createIntent(data: PaymentIntentRequest, idempotencyKey?: string): Promise<any>;
    intent(id: string): Promise<any>;
    cancelIntent(id: string): Promise<any>;
  };
  transactions: {
    list(params?: PageParams): Promise<any>;
    get(id: string): Promise<any>;
    retry(id: string): Promise<any>;
  };
  links: {
    list(params?: PageParams): Promise<any>;
    get(id: string): Promise<any>;
    create(data: PaymentLinkRequest): Promise<any>;
    update(id: string, data: Partial<PaymentLinkRequest> & Record<string, unknown>): Promise<any>;
    remove(id: string): Promise<any>;
  };
  webhooks: {
    list(mode?: "test" | "live"): Promise<any>;
    create(data: WebhookRequest): Promise<any>;
    update(id: string, data: Partial<WebhookRequest> & Record<string, unknown>): Promise<any>;
    remove(id: string): Promise<any>;
    events(): Promise<any>;
    deliveries(id: string, params?: PageParams): Promise<any>;
    retryDelivery(webhookId: string, deliveryId: string): Promise<any>;
    rotateSecret(id: string): Promise<any>;
  };
}

export default ProwlPay;
