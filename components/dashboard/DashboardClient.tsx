'use client'

import { useState, useMemo } from 'react'
import { ChargebackCase, CaseStatus, CASE_STATUS_LABELS } from '@/types'
import { formatCurrency, formatDate, daysUntil, getDeadlineColor } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { TrendingUp, TrendingDown, AlertCircle, CheckCircle, XCircle, Clock } from 'lucide-react'
import ChargebackRateChart from '@/components/dashboard/ChargebackRateChart'
import Link from 'next/link'

const STATUS_COLORS: Record<CaseStatus, string> = {
  open: 'bg-blue-100 text-blue-800',
  waiting_merchant: 'bg-yellow-100 text-yellow-800',
  waiting_bank: 'bg-orange-100 text-orange-800',
  waiting_chargeback: 'bg-purple-100 text-purple-800',
  closed_won: 'bg-green-100 text-green-800',
  chargedback_lost: 'bg-red-100 text-red-800',
}

function getUpcomingDeadlines(cases: ChargebackCase[]) {
  const active = cases.filter(
    (c) => c.status !== 'closed_won' && c.status !== 'chargedback_lost'
  )
  const deadlines: { caseId: string; merchantName: string; label: string; date: string; days: number }[] = []
  for (const c of active) {
    const checks = [
      { label: 'Merchant Response', date: c.deadline_merchant_response },
      { label: 'Pivot → Bank', date: c.deadline_pivot_response },
      { label: 'Chargeback Deadline', date: c.deadline_chargeback },
      { label: 'Arbitration', date: c.arbitration_date },
    ]
    for (const { label, date } of checks) {
      if (!date) continue
      const days = daysUntil(date)
      if (days !== null && days <= 7) {
        deadlines.push({ caseId: c.id, merchantName: c.merchant_name, label, date, days })
      }
    }
  }
  return deadlines.sort((a, b) => a.days - b.days)
}

type BreakdownMap = Record<string, { total: number; won: number; lost: number; amount: number }>

function buildBreakdown(cases: ChargebackCase[], key: (c: ChargebackCase) => string | null): BreakdownMap {
  const map: BreakdownMap = {}
  for (const c of cases) {
    const k = key(c) ?? '—'
    if (!map[k]) map[k] = { total: 0, won: 0, lost: 0, amount: 0 }
    map[k].total++
    if (c.status === 'closed_won') map[k].won++
    if (c.status === 'chargedback_lost') {
      map[k].lost++
      map[k].amount += c.chargeback_amount ?? c.amount
    }
  }
  return map
}

function BreakdownTable({ title, map }: { title: string; map: BreakdownMap }) {
  if (Object.keys(map).length === 0) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100">
              <th className="text-left py-2 text-slate-500 font-medium">Name</th>
              <th className="text-right py-2 text-slate-500 font-medium">Cases</th>
              <th className="text-right py-2 text-slate-500 font-medium">Won</th>
              <th className="text-right py-2 text-slate-500 font-medium">Lost</th>
              <th className="text-right py-2 text-slate-500 font-medium">Amount Lost</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(map)
              .sort((a, b) => b[1].total - a[1].total)
              .map(([name, stats]) => (
                <tr key={name} className="border-b border-slate-50">
                  <td className="py-2 font-medium text-slate-900 font-mono text-xs">{name}</td>
                  <td className="py-2 text-right text-slate-600">{stats.total}</td>
                  <td className="py-2 text-right text-green-600">{stats.won}</td>
                  <td className="py-2 text-right text-red-600">{stats.lost}</td>
                  <td className="py-2 text-right text-red-600">{stats.amount > 0 ? formatCurrency(stats.amount) : '-'}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  )
}

export default function DashboardClient({ cases: allCases }: { cases: ChargebackCase[] }) {
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const cases = useMemo(() => {
    return allCases.filter((c) => {
      const d = c.created_at.slice(0, 10)
      return (!dateFrom || d >= dateFrom) && (!dateTo || d <= dateTo)
    })
  }, [allCases, dateFrom, dateTo])

  const won = cases.filter((c) => c.status === 'closed_won')
  const lost = cases.filter((c) => c.status === 'chargedback_lost')
  const active = cases.filter((c) => c.status !== 'closed_won' && c.status !== 'chargedback_lost')
  const resolved = won.length + lost.length
  const totalLost = lost.reduce((sum, c) => sum + (c.chargeback_amount ?? c.amount), 0)
  const totalAtRisk = active.reduce((sum, c) => sum + (c.chargeback_amount ?? c.amount), 0)
  const winRate = resolved > 0 ? Math.round((won.length / resolved) * 100) : 0

  // Upcoming deadlines always from ALL active cases, unaffected by date filter
  const upcomingDeadlines = useMemo(() => getUpcomingDeadlines(allCases), [allCases])

  const merchantMap = useMemo(() => buildBreakdown(cases, (c) => c.merchant_name), [cases])
  const bankMap = useMemo(() => buildBreakdown(cases, (c) => c.acquiring_bank), [cases])
  const midMap = useMemo(() => buildBreakdown(cases, (c) => c.mid), [cases])

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-slate-500 text-sm mt-1">Chargeback overview and alerts</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-500">From</span>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm text-slate-700"
          />
          <span className="text-sm text-slate-500">To</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm text-slate-700"
          />
          {(dateFrom || dateTo) && (
            <button
              onClick={() => { setDateFrom(''); setDateTo('') }}
              className="text-xs text-slate-400 hover:text-slate-600 underline"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Total Cases</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-slate-900">{cases.length}</div>
            <p className="text-xs text-slate-400 mt-1">{active.length} active</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Win Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <div className="text-3xl font-bold text-slate-900">{winRate}%</div>
              {winRate >= 50 ? (
                <TrendingUp className="w-5 h-5 text-green-500" />
              ) : (
                <TrendingDown className="w-5 h-5 text-red-500" />
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1">{won.length} won / {lost.length} lost</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Amount at Risk</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{formatCurrency(totalAtRisk)}</div>
            <p className="text-xs text-slate-400 mt-1">across {active.length} active cases</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Total Lost</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{formatCurrency(totalLost)}</div>
            <p className="text-xs text-slate-400 mt-1">from {lost.length} chargedback cases</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming deadlines — always all cases */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertCircle className="w-4 h-4 text-orange-500" />
              Upcoming Deadlines (next 7 days)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {upcomingDeadlines.length === 0 ? (
              <p className="text-sm text-slate-400">No deadlines in the next 7 days.</p>
            ) : (
              <div className="space-y-3">
                {upcomingDeadlines.map((d, i) => (
                  <Link
                    key={i}
                    href={`/cases/${d.caseId}`}
                    className="flex items-center justify-between p-3 rounded-lg border border-slate-100 hover:bg-slate-50 transition-colors"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">{d.merchantName}</p>
                      <p className="text-xs text-slate-500">{d.label} · {formatDate(d.date)}</p>
                    </div>
                    <span className={`text-sm ${getDeadlineColor(d.days)}`}>
                      {d.days === 0 ? 'Today' : d.days === 1 ? 'Tomorrow' : `${d.days}d`}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Status breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Status Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(Object.entries(CASE_STATUS_LABELS) as [CaseStatus, string][]).map(([status, label]) => {
              const count = cases.filter((c) => c.status === status).length
              return (
                <div key={status} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {status === 'closed_won' && <CheckCircle className="w-4 h-4 text-green-500" />}
                    {status === 'chargedback_lost' && <XCircle className="w-4 h-4 text-red-500" />}
                    {!['closed_won', 'chargedback_lost'].includes(status) && <Clock className="w-4 h-4 text-slate-400" />}
                    <span className="text-sm text-slate-700">{label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-20 h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${STATUS_COLORS[status].split(' ')[0]}`}
                        style={{ width: cases.length > 0 ? `${(count / cases.length) * 100}%` : '0%' }}
                      />
                    </div>
                    <span className="text-sm font-medium text-slate-900 w-4 text-right">{count}</span>
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>
      </div>

      {/* Breakdown tables */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <BreakdownTable title="By Merchant" map={merchantMap} />
        <BreakdownTable title="By Acquiring Bank" map={bankMap} />
        <BreakdownTable title="By MID" map={midMap} />
      </div>

      {/* Chart */}
      <ChargebackRateChart cases={cases} />
    </div>
  )
}
