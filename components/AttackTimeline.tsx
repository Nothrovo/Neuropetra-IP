'use client';

import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

export default function AttackTimeline({
  timeline,
  rangeDays,
  onRangeChange,
}: {
  timeline: { date: string; count: number }[];
  rangeDays: number;
  onRangeChange: (days: number) => void;
}) {
  const chartData = timeline;
  const total = timeline.reduce((sum, point) => sum + point.count, 0);

  return (
    <div className="rounded-card border border-rule bg-paper-2 p-5 space-y-4 shadow-card">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-rule pb-3">
        <div>
          <h3 className="text-sm font-semibold text-ink">Incident Activity Frequency</h3>
          <p className="text-xs text-muted">
            <span className="font-medium text-ink-2 tabular-nums">{total} events</span> across
            selected filters; daily buckets in UTC
          </p>
        </div>

        {/* 30d / 90d toggle */}
        <div className="inline-flex rounded-control border border-rule bg-paper-3 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => onRangeChange(30)}
            className={`rounded-control px-3 py-1 font-medium whitespace-nowrap transition-colors ${
              rangeDays === 30
                ? 'bg-paper-2 text-ink font-semibold'
                : 'text-ink-2 hover:text-ink'
            }`}
          >
            30 Days
          </button>
          <button
            type="button"
            onClick={() => onRangeChange(90)}
            className={`rounded-control px-3 py-1 font-medium whitespace-nowrap transition-colors ${
              rangeDays === 90
                ? 'bg-paper-2 text-ink font-semibold'
                : 'text-ink-2 hover:text-ink'
            }`}
          >
            90 Days
          </button>
        </div>
      </div>

      <div className="h-52 w-full pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--theme-rule)" vertical={false} />
            <XAxis
              dataKey="date"
              stroke="var(--theme-muted)"
              fontSize={11}
              tickLine={false}
              axisLine={{ stroke: 'var(--theme-rule)' }}
            />
            <YAxis
              stroke="var(--theme-muted)"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--theme-paper-2)',
                borderColor: 'var(--theme-rule-strong)',
                borderRadius: '8px',
                fontSize: '12px',
                color: 'var(--theme-ink)',
              }}
              cursor={{ fill: 'var(--theme-mint-tint)', opacity: 0.45 }}
            />
            <Bar
              dataKey="count"
              name="Events"
              fill="var(--theme-accent)"
              radius={[3, 3, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
