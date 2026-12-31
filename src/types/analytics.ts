export interface DailyTrafficPoint {
  date: string;
  pageviews: number;
  uniqueVisitors: number;
}

export interface RankedTrafficItem {
  label: string;
  count: number;
}

export interface AdminAnalyticsResponse {
  timezone: string;
  today: DailyTrafficPoint;
  yesterday: DailyTrafficPoint;
  last7Days: { pageviews: number; uniqueVisitors: number };
  last30Days: { pageviews: number; uniqueVisitors: number };
  allTime: { pageviews: number; uniqueVisitors: number };
  daily: DailyTrafficPoint[];
  topPages: RankedTrafficItem[];
  topReferrers: RankedTrafficItem[];
  devices: { mobile: number; desktop: number };
  updatedAt: number;
}
