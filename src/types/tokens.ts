export type AiTokenPackageId =
  | "token_1500"
  | "token_3700"
  | "token_8250"
  | "token_17250"
  | "token_35000";

export interface AiTokenPackage {
  id: AiTokenPackageId;
  name: string;
  tagline?: string;
  tokens: number;
  bonusTokens?: number;
  totalTokens: number;
  price: number;
  estimateLabel: string;
  popular?: boolean;
}

export interface AiTokenHistoryItem {
  id: string;
  type: "topup" | "usage";
  amount: number;
  description: string;
  timestamp: number;
  balanceAfter: number;
}

export const AI_TOKEN_PACKAGES: AiTokenPackage[] = [
  {
    id: "token_1500",
    name: "Coba",
    tokens: 1500,
    totalTokens: 1500,
    price: 15000,
    estimateLabel: "≈ 5 video Standar atau 1 video High (per video 1 menit)",
  },
  {
    id: "token_3700",
    name: "Hemat",
    tagline: "Hemat 5%",
    tokens: 3700,
    bonusTokens: 200,
    totalTokens: 3900,
    price: 35000,
    estimateLabel: "≈ 12 video Standar atau 4 video High (per video 1 menit)",
  },
  {
    id: "token_8250",
    name: "Populer",
    tagline: "Hemat 9%",
    tokens: 8250,
    bonusTokens: 750,
    totalTokens: 9000,
    price: 75000,
    popular: true,
    estimateLabel: "≈ 27 video Standar atau 9 video High (per video 1 menit)",
  },
  {
    id: "token_17250",
    name: "Kreator",
    tagline: "Hemat 13%",
    tokens: 17250,
    bonusTokens: 2250,
    totalTokens: 19500,
    price: 150000,
    estimateLabel: "≈ 58 video Standar atau 19 video High (per video 1 menit)",
  },
  {
    id: "token_35000",
    name: "Studio",
    tagline: "Hemat 14%",
    tokens: 35000,
    bonusTokens: 5000,
    totalTokens: 40000,
    price: 300000,
    estimateLabel: "≈ 118 video Standar atau 38 video High (per video 1 menit)",
  },
];

export const TOKEN_COSTS = {
  standardVideoPerMinute: 300,
  highVideoPerMinute: 1500,
  generateScript: 50,
  generateBatchAdvanced: 250,
  claudeAdvancedPerScene: 100,
  standardPerScene: 100,
  highPerScene: 150,
  generateVisualImage: 100,
  elevenlabsMinPerVoice: 10,
  elevenlabsCharsPerToken: 10,
};

export function estimateElevenLabsTokens(text: string): number {
  const len = text.trim().length;
  if (!len) return TOKEN_COSTS.elevenlabsMinPerVoice;
  return Math.max(
    TOKEN_COSTS.elevenlabsMinPerVoice,
    Math.ceil(len / TOKEN_COSTS.elevenlabsCharsPerToken)
  );
}

