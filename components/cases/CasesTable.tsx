'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChargebackCase, CaseStatus, CASE_STATUS_LABELS, CASE_STATUS_COLORS } from '@/types'
import { formatCurrency, formatDate, daysUntil, getDeadlineColor } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Search } from 'lucide-react'

export default function CasesTable({ cases }: { cases: ChargebackCase[] }) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const filtered = cases.filter((c) => {
    const matchesSearch =
      search === '' ||
      c.transaction_id.toLowerCase().includes(search.toLowerCase()) ||
      c.merchant_name.toLowerCase().includes(search.toLowerCase()) ||
      (c.card_number ?? '').includes(search) ||
      (c.rrn ?? '').toLowerCase().includes(search.toLowerCase())
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter
    return matchesSearch && matchesStatus
  })

  // Nearest deadline for display
  function nearestDeadline(c: ChargebackCase): { label: string; date: string; days: number } | null {
    const deadlines = [
      { label: 'Merchant', date: c.deadline_merchant_response },
      { label: 'Bank', date: c.deadline_pivot_response },
      { label: 'CB', date: c.deadline_chargeback },
      { label: 'Arbitration', date: c.arbitration_date },
    ]
    const upcoming = deadlines
      .filter((d) => d.date !== null)
      .map((d) => ({ ...d, days: daysUntil(d.date!) ?? 999 }))
      .sort((a, b) => a.days - b.days)
    return upcoming[0] ? { label: upcoming[0].label, date: upcoming[0].date!, days: upcoming[0].days } : null
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            placeholder="Search transaction ID, merchant..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? 'all')}>
          <SelectTrigger className="w-52">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {(Object.entries(CASE_STATUS_LABELS) as [CaseStatus, string][]).map(([val, label]) => (
              <SelectItem key={val} value={val}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="text-left px-4 py-3 text-slate-500 font-medium">Transaction ID</th>
              <th className="text-left px-4 py-3 text-slate-500 font-medium">Merchant</th>
              <th className="text-left px-4 py-3 text-slate-500 font-medium">Amount</th>
              <th className="text-left px-4 py-3 text-slate-500 font-medium">Status</th>
              <th className="text-left px-4 py-3 text-slate-500 font-medium">Nearest Deadline</th>
              <th className="text-left px-4 py-3 text-slate-500 font-medium">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-12 text-slate-400">
                  No cases found.
                </td>
              </tr>
            ) : (
              filtered.map((c) => {
                const deadline = nearestDeadline(c)
                return (
                  <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3">
                      <Link href={`/cases/${c.id}`} className="font-mono text-xs text-blue-600 hover:underline">
                        {c.transaction_id}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-900">{c.merchant_name}</td>
                    <td className="px-4 py-3 text-slate-900">{formatCurrency(c.chargeback_amount ?? c.amount)}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${CASE_STATUS_COLORS[c.status]}`}>
                        {CASE_STATUS_LABELS[c.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {deadline && c.status !== 'closed_won' && c.status !== 'chargedback_lost' ? (
                        <div>
                          <span className={`text-xs ${getDeadlineColor(deadline.days)}`}>
                            {deadline.days === 0 ? 'Today' : deadline.days < 0 ? `${Math.abs(deadline.days)}d overdue` : `${deadline.days}d`}
                          </span>
                          <span className="text-xs text-slate-400 ml-1">({deadline.label})</span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-500 text-xs">{formatDate(c.created_at)}</td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
