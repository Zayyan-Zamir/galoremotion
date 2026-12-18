import { AiTokenPackageId } from "./tokens";

export type MembershipPlanId =
  | "monthly"
  | "yearly"
  | "credit_10"
  | "credit_20"
  | AiTokenPackageId;

export type MembershipOrderStatus =
  | "awaiting_payment"
  | "pending_verification"
  | "active"
  | "rejected";

export interface MembershipPlan {
  id: MembershipPlanId;
  name: string;
  durationLabel: string;
  price: number;
  originalPrice?: number;
  note: string;
  credits?: number;
}

export type GatewayProvider = "manual" | "tripay" | "duitku" | "fintar";

export interface GatewayChannel {
  code: string;
  name: string;
  group: string;
  feeText?: string;
}

export interface GatewayConfig {
  provider: GatewayProvider;
  configured: boolean;
  sandbox: boolean;
  channels: GatewayChannel[];
}

export interface PaymentConfig {
  plans: MembershipPlan[];
  payment: {
    bankName: string;
    accountNumber: string;
    accountHolder: string;
    ewallet: string;
    adminWhatsapp: string;
  };
  gateway?: GatewayConfig;
}

export interface MembershipOrderSummary {
  orderCode: string;
  fullName: string;
  email: string;
  whatsapp: string;
  planId: MembershipPlanId;
  planLabel: string;
  basePrice: number;
  uniqueCode: number;
  exactAmount: number;
  status: MembershipOrderStatus;
  createdAt: number;
  confirmedAt?: number;
  activatedAt?: number;
  senderName?: string;
  paymentMethod?: string;
  amountPaid?: number;
  transferDate?: string;
  notes?: string;
  rejectionReason?: string;
  creditsGranted?: number;
  tokensGranted?: number;
  tokensRemaining?: number;
  gatewayProvider?: GatewayProvider;
  gatewayMethod?: string;
  gatewayReference?: string;
  paymentUrl?: string;
  payCode?: string;
  qrUrl?: string;
  qrString?: string;
  gatewayExpiredAt?: number;
  referralCode?: string;
  commissionAmount?: number;
}

export interface AdminMembershipOrder extends MembershipOrderSummary {
  proofDataUrl?: string;
  memberPass?: string;
}

export interface MemberSession {
  email: string;
  fullName: string;
  orderCode: string;
  planId?: MembershipPlanId;
  planLabel: string;
  memberCode: string;
  activatedAt: number;
  creditsRemaining?: number;
  tokensRemaining?: number;
  tokensGranted?: number;
}
