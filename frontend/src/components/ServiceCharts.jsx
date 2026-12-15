import { useState } from 'react';
import { BarChart3, TrendingUp, PieChart } from 'lucide-react';

const STATUS_COLORS = {
  PENDING: '#f59e0b',
  APPROVED: '#3b82f6',
  IN_SERVICE: '#6366f1',
  COMPLETED: '#10b981',
  CANCELLED: '#94a3b8',
  REJECTED: '#ef4444'
};

const DONUT_COLORS = ['#176bd2', '#10b981', '#f59e0b', '#6366f1', '#ec4899', '#0ea5e9'];

export default function ServiceCharts({ analytics, requests = [] }) {
  const [hoveredBar, setHoveredBar] = useState(null);
  const [hoveredSlice, setHoveredSlice] = useState(null);

  // 1. Status Breakdown (fallback to client requests if analytics not yet loaded)
  const rawStatus = analytics?.statusBreakdown?.length
    ? analytics.statusBreakdown
    : Object.entries(
        requests.reduce((acc, r) => {
          const s = r.status || 'PENDING';
          acc[s] = (acc[s] || 0) + 1;
          return acc;
        }, {})
      ).map(([status, count]) => ({ status, count }));

  const statusData = ['PENDING', 'APPROVED', 'IN_SERVICE', 'COMPLETED', 'CANCELLED'].map((st) => {
    const found = rawStatus.find((x) => String(x.status).toUpperCase() === st);
    return {
      label: st.replace('_', ' '),
      key: st,
      count: found ? Number(found.count) : 0,
      color: STATUS_COLORS[st] || '#176bd2'
    };
  });
  const maxStatusCount = Math.max(1, ...statusData.map((d) => d.count));

  // 2. Monthly Trend (last 6 months)
  const monthLabels = (() => {
    if (analytics?.monthlyTrend?.length) {
      return analytics.monthlyTrend.map((m) => ({
        month: m.month,
        serviceCount: Number(m.serviceCount || 0),
        billingAmount: Number(m.billingAmount || 0)
      }));
    }
    const now = new Date();
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      return { month: ym, serviceCount: 0, billingAmount: 0 };
    });
  })();
  const maxTrendCount = Math.max(1, ...monthLabels.map((m) => m.serviceCount));

  // Build SVG polyline points for Monthly Trend
  const chartW = 340;
  const chartH = 140;
  const padX = 28;
  const padY = 18;
  const usableW = chartW - padX * 2;
  const usableH = chartH - padY * 2;

  const trendPoints = monthLabels.map((m, i) => {
    const x = monthLabels.length === 1
      ? padX + usableW / 2
      : padX + (i / (monthLabels.length - 1)) * usableW;
    const y = padY + usableH - (m.serviceCount / maxTrendCount) * usableH;
    return { ...m, x, y };
  });

  const polylineStr = trendPoints.map((p) => `${p.x},${p.y}`).join(' ');
  const areaStr = trendPoints.length
    ? `${trendPoints[0].x},${padY + usableH} ${polylineStr} ${trendPoints[trendPoints.length - 1].x},${padY + usableH}`
    : '';

  // 3. Category / Service Type Breakdown Donut Chart
  const rawDist = analytics?.categoryBreakdown?.length
    ? analytics.categoryBreakdown.map((c) => ({
        label: c.category,
        count: Number(c.itemCount || 0)
      }))
    : analytics?.serviceTypeBreakdown?.length
      ? analytics.serviceTypeBreakdown.map((s) => ({
          label: s.label,
          count: Number(s.count || 0)
        }))
      : Object.entries(
          requests.reduce((acc, r) => {
            const k = r.serviceType || 'General service';
            acc[k] = (acc[k] || 0) + 1;
            return acc;
          }, {})
        ).map(([label, count]) => ({ label, count }));

  const totalDist = rawDist.reduce((sum, d) => sum + d.count, 0);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let offsetAccum = 0;

  const slices = rawDist.slice(0, 6).map((item, idx) => {
    const pct = totalDist > 0 ? item.count / totalDist : 0;
    const dash = pct * circumference;
    const slice = {
      ...item,
      pct: Math.round(pct * 100),
      dash,
      offset: offsetAccum,
      color: DONUT_COLORS[idx % DONUT_COLORS.length]
    };
    offsetAccum += dash;
    return slice;
  });

  return (
    <div className="charts-grid">
      {/* CHART 1: SERVICE STATUS BAR CHART */}
      <section className="chart-card">
        <div className="chart-head">
          <div>
            <p className="eyebrow dark">CHART 01</p>
            <h3>Service status overview</h3>
          </div>
          <BarChart3 size={18} className="chart-icon" />
        </div>

        <svg viewBox="0 0 340 165" className="chart-svg" role="img" aria-label="Service status bar chart">
          {[0, 0.5, 1].map((frac, idx) => {
            const y = 20 + (1 - frac) * 108;
            return (
              <line
                key={idx}
                x1="20"
                y1={y}
                x2="325"
                y2={y}
                stroke="#e8edf3"
                strokeDasharray="3 3"
              />
            );
          })}
          {statusData.map((d, idx) => {
            const barW = 36;
            const gap = 22;
            const x = 30 + idx * (barW + gap);
            const h = (d.count / maxStatusCount) * 104;
            const y = 128 - h;
            const active = hoveredBar === idx;
            return (
              <g
                key={d.key}
                onMouseEnter={() => setHoveredBar(idx)}
                onMouseLeave={() => setHoveredBar(null)}
                style={{ cursor: 'pointer' }}
              >
                <rect
                  x={x}
                  y={Math.min(y, 124)}
                  width={barW}
                  height={Math.max(4, h)}
                  rx="6"
                  fill={d.color}
                  opacity={active ? 1 : 0.88}
                />
                <text
                  x={x + barW / 2}
                  y={Math.min(y, 124) - 6}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill="#101923"
                >
                  {d.count}
                </text>
                <text
                  x={x + barW / 2}
                  y="148"
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="600"
                  fill="#687686"
                >
                  {d.label.split(' ')[0]}
                </text>
              </g>
            );
          })}
        </svg>
      </section>

      {/* CHART 2: MONTHLY SERVICE & BILLING TREND */}
      <section className="chart-card">
        <div className="chart-head">
          <div>
            <p className="eyebrow dark">CHART 02</p>
            <h3>Monthly service trend</h3>
          </div>
          <TrendingUp size={18} className="chart-icon" />
        </div>

        <svg viewBox="0 0 340 165" className="chart-svg" role="img" aria-label="Monthly service trend chart">
          <defs>
            <linearGradient id="trendAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#176bd2" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#176bd2" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {[0, 0.5, 1].map((frac, idx) => {
            const y = padY + (1 - frac) * usableH;
            return (
              <line
                key={idx}
                x1={padX}
                y1={y}
                x2={chartW - padX}
                y2={y}
                stroke="#e8edf3"
                strokeDasharray="3 3"
              />
            );
          })}
          {areaStr && <polygon points={areaStr} fill="url(#trendAreaGrad)" />}
          {polylineStr && (
            <polyline
              fill="none"
              stroke="#176bd2"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polylineStr}
            />
          )}
          {trendPoints.map((p, idx) => (
            <g key={p.month + idx}>
              <circle cx={p.x} cy={p.y} r="4.5" fill="#fff" stroke="#176bd2" strokeWidth="2.5" />
              <text x={p.x} y={p.y - 9} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#101923">
                {p.serviceCount}
              </text>
              <text x={p.x} y="150" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#687686">
                {p.month.slice(5)}
              </text>
            </g>
          ))}
        </svg>
      </section>

      {/* CHART 3: PARTS & SERVICE CATEGORY BREAKDOWN */}
      <section className="chart-card">
        <div className="chart-head">
          <div>
            <p className="eyebrow dark">CHART 03</p>
            <h3>Parts & service mix</h3>
          </div>
          <PieChart size={18} className="chart-icon" />
        </div>

        <div className="donut-wrap">
          <svg viewBox="0 0 140 140" className="donut-svg" role="img" aria-label="Parts and service breakdown donut chart">
            <circle cx="70" cy="70" r={radius} fill="none" stroke="#edf1f6" strokeWidth="16" />
            {slices.map((s, idx) => (
              <circle
                key={s.label + idx}
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={s.color}
                strokeWidth={hoveredSlice === idx ? 19 : 16}
                strokeDasharray={`${s.dash} ${circumference - s.dash}`}
                strokeDashoffset={-s.offset}
                transform="rotate(-90 70 70)"
                onMouseEnter={() => setHoveredSlice(idx)}
                onMouseLeave={() => setHoveredSlice(null)}
                style={{ cursor: 'pointer', transition: 'stroke-width 0.15s ease' }}
              />
            ))}
            <text x="70" y="66" textAnchor="middle" fontSize="18" fontWeight="800" fill="#101923">
              {totalDist}
            </text>
            <text x="70" y="81" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#738293">
              TOTAL ITEMS
            </text>
          </svg>

          <div className="donut-legend">
            {slices.length === 0 ? (
              <p className="muted">No service items recorded yet.</p>
            ) : (
              slices.map((s, idx) => (
                <div
                  key={s.label + idx}
                  className="legend-row"
                  onMouseEnter={() => setHoveredSlice(idx)}
                  onMouseLeave={() => setHoveredSlice(null)}
                >
                  <span className="legend-dot" style={{ background: s.color }} />
                  <span className="legend-name">{s.label}</span>
                  <b>{s.count} ({s.pct}%)</b>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
