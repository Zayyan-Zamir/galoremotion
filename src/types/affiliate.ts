export interface AffiliateSaleRecord {
  orderCode: string;
  planId: string;
  planLabel: string;
  buyerName: string;
  basePrice: number;
  commissionAmount: number;
  commissionRate: number;
  status: "pending" | "approved" | "paid_to_affiliate";
  createdAt: number;
  activatedAt?: number;
}

export interface AffiliatePayoutRecord {
  id: string;
  amount: number;
  paidAt: number;
  note?: string;
}

export interface StoredAffiliate {
  code: string;
  fullName: string;
  email: string;
  whatsapp: string;
  payoutMethod: string;
  createdAt: number;
  totalClicks: number;
  totalOrders: number;
  balance: number;
  totalEarnings: number;
  totalWithdrawn: number;
  sales: AffiliateSaleRecord[];
  payouts: AffiliatePayoutRecord[];
}

export interface AffiliateSummary {
  code: string;
  fullName: string;
  email: string;
  whatsapp: string;
  payoutMethod: string;
  createdAt: number;
  totalClicks: number;
  totalOrders: number;
  balance: number;
  totalEarnings: number;
  totalWithdrawn: number;
  sales: AffiliateSaleRecord[];
  payouts: AffiliatePayoutRecord[];
  affiliateUrl: string;
}

export const AFFILIATE_RATES = {
  yearly: 0.3, // 30% untuk Lifetime
  monthly: 0.4, // 40% untuk Bulanan
  token: 0.15, // 15% untuk paket Token AI
};
