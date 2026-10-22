import { apiClient } from "../../../shared/api";
export interface KaspiConnection {
  id: string | null;
  clubId: string;
  status: "CONNECTED" | "DISABLED" | "REAUTH_REQUIRED";
  organizationName: string | null;
  configured: boolean;
}
export interface PaymentAttempt {
  id: string;
  type: "QR" | "INVOICE";
  status: "CREATING" | "PENDING" | "UNKNOWN" | "SUCCEEDED" | "FAILED" | "EXPIRED";
  externalId: string | null;
  amount: number;
  qrToken: string | null;
  expiresAt: string | null;
  providerStatus: string | null;
  issue: string | null;
  paymentId: string | null;
  createdAt: string;
}
export interface Invoice {
  id: string;
  number: string;
  period: string;
  amount: number;
  currency: string;
  dueDate: string;
  status: "OPEN" | "PAID";
  overdue: boolean;
  attempts: PaymentAttempt[];
}
export interface ReconciliationItem {
  contractId: string;
  invoiceId: string;
  invoiceNumber: string;
  attempt: PaymentAttempt;
}
export const OnlinePaymentsApi = {
  reconciliation: (branch: string) =>
    apiClient.get<ReconciliationItem[]>(`/admin/branches/${branch}/kaspi/reconciliation`),
  connection: (branch: string) => apiClient.get<KaspiConnection>(`/admin/branches/${branch}/kaspi`),
  auth: (branch: string, phone: string) =>
    apiClient.post<{ smsSent: boolean }>(`/admin/branches/${branch}/kaspi/auth`, { phone }),
  verify: (branch: string, otp: string) =>
    apiClient.post<KaspiConnection>(`/admin/branches/${branch}/kaspi/verify`, { otp }),
  disable: (branch: string) =>
    apiClient.post<KaspiConnection>(`/admin/branches/${branch}/kaspi/disable`, {}),
  list: (contract: string) => apiClient.get<Invoice[]>(`/admin/contracts/${contract}/invoices`),
  create: (contract: string, body: { period: string; amount: number; dueDate: string }) =>
    apiClient.post<Invoice>(`/admin/contracts/${contract}/invoices`, body),
  start: (invoice: string, body: { requestId: string; type: "QR" | "INVOICE"; phone?: string }) =>
    apiClient.post<PaymentAttempt>(`/admin/invoices/${invoice}/attempts`, body),
  refresh: (attempt: string) =>
    apiClient.post<PaymentAttempt>(`/admin/payment-attempts/${attempt}/refresh`, {}),
};
export function safeKaspiUrl(value: string | null): string | null {
  try {
    const url = new URL(value || "");
    return url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      ["pay.kaspi.kz", "qr.kaspi.kz"].includes(url.hostname) &&
      (!url.port || url.port === "443")
      ? url.href
      : null;
  } catch {
    return null;
  }
}
