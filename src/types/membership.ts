export type MembershipPlanId = "monthly" | "yearly";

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
  note: string;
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
}

export interface AdminMembershipOrder extends MembershipOrderSummary {
  proofDataUrl?: string;
  memberPass?: string;
}

export interface MemberSession {
  email: string;
  fullName: string;
  orderCode: string;
  planLabel: string;
  memberCode: string;
  activatedAt: number;
}
