import { useMemo, useState } from "react";
import { BarChart3, Globe, Monitor, Smartphone, TrendingUp, Users } from "lucide-react";
import { AdminAnalyticsResponse } from "../types/analytics";

interface AdminTrafficPanelProps {
  analytics: AdminAnalyticsResponse | null;
  isLoading: boolean;
}

function formatDateShort(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const m = Number(parts[1]) - 1;
  return `${parts[2]} ${months[m] || parts[1]}`;
}

function formatPageLabel(path: string): string {
  if (path === "/") return "/ (Beranda)";
  if (path === "/app") return "/app (Studio)";
  if (path === "/promo") return "/promo (Demo)";
  if (path === "/konfirmasi") return "/konfirmasi (Pembayaran)";
  return path;
}

export function AdminTrafficPanel({ analytics, isLoading }: AdminTrafficPanelProps) {
  const [rangeDays, setRangeDays] = useState<14 | 30>(14);
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  const chartSeries = useMemo(() => {
    const raw = analytics?.daily || [];
    return raw.slice(-rangeDays);
  }, [analytics, rangeDays]);

  const maxPv = useMemo(
    () => Math.max(1, ...chartSeries.map((d) => d.pageviews)),
    [chartSeries]
  );

  const hoveredPoint = useMemo(() => {
    if (!hoveredDate) return chartSeries[chartSeries.length - 1] || null;
    return chartSeries.find((d) => d.date === hoveredDate) || null;
  }, [chartSeries, hoveredDate]);

  const totalDevices = (analytics?.devices.mobile || 0) + (analytics?.devices.desktop || 0);
  const mobilePct = totalDevices > 0 ? Math.round(((analytics?.devices.mobile || 0) / totalDevices) * 100) : 0;
  const desktopPct = totalDevices > 0 ? 100 - mobilePct : 0;

  const topPageMax = Math.max(1, ...(analytics?.topPages || []).map((p) => p.count));
  const topRefMax = Math.max(1, ...(analytics?.topReferrers || []).map((r) => r.count));
  const tableRows = useMemo(() => [...(analytics?.daily || [])].reverse(), [analytics]);

  if (!analytics && isLoading) {
    return (
      <div className="galore-card p-6 text-center text-xs text-[#94a3b8]">
        Memuat statistik traffic harian...
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="galore-card p-6 text-center text-xs text-[#94a3b8]">
        Data traffic belum tersedia. Klik <strong>Muat Ulang Data</strong> untuk mengambil statistik terbaru.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="galore-card border-[#00f0ff]/40 p-4">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#94a3b8]">
            <span>Hari Ini ({formatDateShort(analytics.today.date)})</span>
            <Users className="h-3.5 w-3.5 text-[#00f0ff]" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-[#00f0ff] tabular-nums">
            {analytics.today.uniqueVisitors.toLocaleString("id-ID")}
          </p>
          <p className="mt-0.5 text-[11px] font-semibold text-[#cbd5e1]">
            pengunjung unik · {analytics.today.pageviews.toLocaleString("id-ID")} views
          </p>
        </div>

        <div className="galore-card p-4">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#94a3b8]">
            <span>Kemarin ({formatDateShort(analytics.yesterday.date)})</span>
            <BarChart3 className="h-3.5 w-3.5 text-[#a78bfa]" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-[#f1f5f9] tabular-nums">
            {analytics.yesterday.uniqueVisitors.toLocaleString("id-ID")}
          </p>
          <p className="mt-0.5 text-[11px] font-semibold text-[#94a3b8]">
            pengunjung unik · {analytics.yesterday.pageviews.toLocaleString("id-ID")} views
          </p>
        </div>

        <div className="galore-card p-4">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#94a3b8]">
            <span>7 Hari Terakhir</span>
            <TrendingUp className="h-3.5 w-3.5 text-[#22ff88]" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-[#22ff88] tabular-nums">
            {analytics.last7Days.uniqueVisitors.toLocaleString("id-ID")}
          </p>
          <p className="mt-0.5 text-[11px] font-semibold text-[#94a3b8]">
            pengunjung unik · {analytics.last7Days.pageviews.toLocaleString("id-ID")} views
          </p>
        </div>

        <div className="galore-card p-4">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#94a3b8]">
            <span>30 Hari Terakhir</span>
            <Globe className="h-3.5 w-3.5 text-[#facc15]" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-[#facc15] tabular-nums">
            {analytics.last30Days.uniqueVisitors.toLocaleString("id-ID")}
          </p>
          <p className="mt-0.5 text-[11px] font-semibold text-[#94a3b8]">
            total tercatat: {analytics.allTime.pageviews.toLocaleString("id-ID")} views
          </p>
        </div>
      </div>

      {/* Daily Bar Chart */}
      <div className="galore-card space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9] sm:text-base">
              Grafik Kunjungan Harian (WIB)
            </h2>
            {hoveredPoint && (
              <p className="text-[11px] font-semibold text-[#94a3b8]">
                <span className="text-[#f1f5f9]">{formatDateShort(hoveredPoint.date)}</span>:{" "}
                <span className="font-mono text-[#00f0ff]">
                  {hoveredPoint.uniqueVisitors.toLocaleString("id-ID")} unik
                </span>{" "}
                ·{" "}
                <span className="font-mono text-[#22ff88]">
                  {hoveredPoint.pageviews.toLocaleString("id-ID")} views
                </span>
              </p>
            )}
          </div>
          <div className="flex gap-1 rounded-xl border border-white/10 bg-[#070912] p-1">
            {([14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setRangeDays(days)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                  rangeDays === days
                    ? "bg-[#00f0ff] text-[#060913]"
                    : "text-[#94a3b8] hover:text-white"
                }`}
              >
                {days} Hari
              </button>
            ))}
          </div>
        </div>

        <div className="flex h-44 items-end gap-1.5 border-b border-white/10 pb-2 pt-3">
          {chartSeries.map((pt) => {
            const pvHeight = pt.pageviews > 0 ? Math.max(8, Math.round((pt.pageviews / maxPv) * 100)) : 2;
            const uvHeight =
              pt.uniqueVisitors > 0 ? Math.max(6, Math.round((pt.uniqueVisitors / maxPv) * 100)) : 0;
            const isSelected = hoveredPoint?.date === pt.date;
            return (
              <button
                key={pt.date}
                type="button"
                onMouseEnter={() => setHoveredDate(pt.date)}
                onFocus={() => setHoveredDate(pt.date)}
                onClick={() => setHoveredDate(pt.date)}
                aria-label={`${pt.date}: ${pt.uniqueVisitors} unik, ${pt.pageviews} views`}
                className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1 focus:outline-none"
              >
                <div className="relative flex h-full w-full items-end justify-center">
                  <div
                    style={{ height: `${pvHeight}%` }}
                    className={`w-full max-w-[26px] rounded-t-md transition ${
                      isSelected ? "bg-[#22ff88]/55" : "bg-[#22ff88]/25 group-hover:bg-[#22ff88]/45"
                    }`}
                  />
                  {uvHeight > 0 && (
                    <div
                      style={{ height: `${uvHeight}%` }}
                      className={`absolute bottom-0 w-full max-w-[16px] rounded-t-sm transition ${
                        isSelected ? "bg-[#00f0ff]" : "bg-[#00f0ff]/80 group-hover:bg-[#00f0ff]"
                      }`}
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[10px] font-semibold text-[#64748b]">
          <span>{chartSeries[0] ? formatDateShort(chartSeries[0].date) : "-"}</span>
          <div className="flex items-center gap-3 text-[10px] text-[#94a3b8]">
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-2 w-2 rounded-sm bg-[#00f0ff]" />
              Pengunjung Unik
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-2 w-2 rounded-sm bg-[#22ff88]/50" />
              Pageviews
            </span>
          </div>
          <span>
            {chartSeries.length > 0 ? formatDateShort(chartSeries[chartSeries.length - 1].date) : "-"}
          </span>
        </div>
      </div>

      {/* Breakdowns */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="galore-card space-y-3 p-4">
          <h3 className="font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9]">
            Halaman Populer (30 Hari)
          </h3>
          {analytics.topPages.length === 0 ? (
            <p className="text-xs text-[#64748b]">Belum ada kunjungan tercatat.</p>
          ) : (
            <div className="space-y-2.5">
              {analytics.topPages.map((item) => (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-semibold text-[#cbd5e1]">
                      {formatPageLabel(item.label)}
                    </span>
                    <span className="font-mono font-bold text-[#00f0ff] tabular-nums">
                      {item.count.toLocaleString("id-ID")}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-[#00f0ff]"
                      style={{ width: `${Math.max(4, Math.round((item.count / topPageMax) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="galore-card space-y-3 p-4">
          <h3 className="font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9]">
            Sumber Pengunjung (30 Hari)
          </h3>
          {analytics.topReferrers.length === 0 ? (
            <p className="text-xs text-[#64748b]">Belum ada data sumber kunjungan.</p>
          ) : (
            <div className="space-y-2.5">
              {analytics.topReferrers.map((item) => (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-semibold text-[#cbd5e1]">{item.label}</span>
                    <span className="font-mono font-bold text-[#22ff88] tabular-nums">
                      {item.count.toLocaleString("id-ID")}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-[#22ff88]"
                      style={{ width: `${Math.max(4, Math.round((item.count / topRefMax) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="galore-card space-y-3 p-4">
          <h3 className="font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9]">
            Perangkat (30 Hari)
          </h3>
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#070912] px-3 py-2.5">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-[#cbd5e1]">
                <Smartphone className="h-4 w-4 text-[#00f0ff]" />
                HP / Mobile
              </span>
              <span className="font-mono text-sm font-extrabold text-[#00f0ff] tabular-nums">
                {mobilePct}%
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#070912] px-3 py-2.5">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-[#cbd5e1]">
                <Monitor className="h-4 w-4 text-[#a78bfa]" />
                Desktop / Laptop
              </span>
              <span className="font-mono text-sm font-extrabold text-[#a78bfa] tabular-nums">
                {desktopPct}%
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-[#64748b]">
              Pengunjung unik dihitung harian memakai hash anonim (tanpa menyimpan IP asli maupun cookie).
              Bot mesin pencari otomatis disaring.
            </p>
          </div>
        </div>
      </div>

      {/* Daily History Table */}
      <div className="galore-card overflow-hidden">
        <div className="border-b border-white/10 px-4 py-3">
          <h3 className="font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9]">
            Riwayat 30 Hari Terakhir
          </h3>
        </div>
        <div className="max-h-72 overflow-x-auto overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-[#070912] text-[10px] font-extrabold uppercase tracking-wider text-[#94a3b8]">
              <tr>
                <th className="px-4 py-2.5">Tanggal (WIB)</th>
                <th className="px-4 py-2.5 text-right">Pengunjung Unik</th>
                <th className="px-4 py-2.5 text-right">Pageviews</th>
                <th className="px-4 py-2.5 text-right">Views / Unik</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {tableRows.map((row) => {
                const ratio =
                  row.uniqueVisitors > 0 ? (row.pageviews / row.uniqueVisitors).toFixed(1) : "0.0";
                return (
                  <tr key={row.date} className="hover:bg-white/5">
                    <td className="px-4 py-2 font-mono font-semibold text-[#cbd5e1]">
                      {formatDateShort(row.date)} <span className="text-[#64748b]">({row.date})</span>
                    </td>
                    <td className="px-4 py-2 text-right font-mono font-bold text-[#00f0ff] tabular-nums">
                      {row.uniqueVisitors.toLocaleString("id-ID")}
                    </td>
                    <td className="px-4 py-2 text-right font-mono font-bold text-[#22ff88] tabular-nums">
                      {row.pageviews.toLocaleString("id-ID")}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-[#94a3b8] tabular-nums">
                      {ratio}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
