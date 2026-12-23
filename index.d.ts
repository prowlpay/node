export interface ProwlPayOptions { apiKey: string; baseUrl?: string; fetch?: typeof fetch; timeout?: number; }
export declare const SANDBOX_BASE_URL: string;
export declare class ProwlPayError extends Error { status: number | null; code: string | null; body: unknown; }
export declare function verifyWebhookSignature(payload: string | Buffer, signature: string, secret: string): boolean;
export declare function isWebhookTimestampFresh(timestamp: string, opts?: { toleranceSeconds?: number; now?: number }): boolean;
type Any = Record<string, unknown>;
type Res = Promise<{ success: boolean; message?: string; data: any; meta?: any }>;
export interface Payments {
  stkPush(data: Any): Res;
  status(id: string): Res;
}
export interface Channels {
  banks(): Res;
  list(): Res;
  get(id: string): Res;
  create(data: Any): Res;
  update(id: string, data: Any): Res;
  favorite(id: string): Res;
  remove(id: string): Res;
}
export interface Links {
  list(params?: Any): Res;
  create(data: Any): Res;
  get(id: string): Res;
  update(id: string, data: Any): Res;
  remove(id: string): Res;
  analytics(id: string): Res;
  transactions(id: string, params?: Any): Res;
  qr(id: string): Res;
}
export interface Invoices {
  list(params?: Any): Res;
  create(data: Any): Res;
  get(id: string): Res;
  update(id: string, data: Any): Res;
  remove(id: string): Res;
  send(id: string, data: Any): Res;
  cancel(id: string): Res;
  markPaid(id: string): Res;
}
export interface Payouts {
  send(data: Any, idempotencyKey?: string): Res;
  bulk(data: Any, idempotencyKey?: string): Res;
  list(params?: Any): Res;
  status(id: string): Res;
  fees(params?: Any): Res;
}
export interface ScheduledPayouts {
  list(): Res;
  create(data: Any): Res;
  update(id: string, data: Any): Res;
  runs(id: string): Res;
  pause(id: string): Res;
  cancel(id: string): Res;
  resume(id: string, data: Any): Res;
}
export interface Contacts {
  list(params?: Any): Res;
  groups(): Res;
  create(data: Any): Res;
  import(data: Any): Res;
  update(id: string, data: Any): Res;
  remove(id: string): Res;
}
export interface Wallet {
  get(params?: Any): Res;
  b2c(): Res;
  topup(data: Any): Res;
  topupStatus(id: string): Res;
  withdraw(data: Any, idempotencyKey?: string): Res;
}
export interface Transactions {
  list(params?: Any): Res;
  get(id: string): Res;
  stats(): Res;
  retry(id: string): Res;
}
export interface Credits {
  balance(): Res;
  usage(params?: Any): Res;
  topup(data: Any): Res;
  topupStatus(id: string): Res;
  claimPromo(data: Any): Res;
}
export interface Messaging {
  smsHealth(): Res;
  sendSms(data: Any, idempotencyKey?: string): Res;
  smsMessages(params?: Any): Res;
  whatsappHealth(): Res;
  sendWhatsapp(data: Any, idempotencyKey?: string): Res;
}
export interface Webhooks {
  list(params?: Any): Res;
  create(data: Any): Res;
  update(id: string, data: Any): Res;
  remove(id: string): Res;
  events(): Res;
  deliveries(id: string, params?: Any): Res;
  retryDelivery(id: string, id2: string): Res;
  rotateSecret(id: string): Res;
}
export interface ApiKeys {
  list(): Res;
}
export declare class ProwlPay {
  constructor(opts: ProwlPayOptions);
  payments: Payments;
  channels: Channels;
  links: Links;
  invoices: Invoices;
  payouts: Payouts;
  scheduledPayouts: ScheduledPayouts;
  contacts: Contacts;
  wallet: Wallet;
  transactions: Transactions;
  credits: Credits;
  messaging: Messaging;
  webhooks: Webhooks;
  apiKeys: ApiKeys;
  request(path: string, opts?: { method?: string; body?: unknown; headers?: Record<string,string> }): Res;
}
export default ProwlPay;
