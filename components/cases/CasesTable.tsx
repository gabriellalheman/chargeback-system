'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { ChargebackCase, CaseStatus, CASE_STATUS_LABELS, CASE_STATUS_COLORS } from '@/types'
import { formatCurrency, formatDate, daysUntil, getDeadlineColor } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Search, Download } from 'lucide-react'

export default function CasesTable({ cases }: { cases: ChargebackCase[] }) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [merchantFilter, setMerchantFilter] = useState<string>('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const merchants = useMemo(
    () => Array.from(new Set(cases.map((c) => c.merchant_name))).sort(),
    [cases]
  )

  const filtered = cases.filter((c) => {
    const q = search.toLowerCase()
    const matchesSearch =
      q === '' ||
      c.transaction_id.toLowerCase().includes(q) ||
      c.merchant_name.toLowerCase().includes(q) ||
      (c.client_transaction_id ?? '').toLowerCase().includes(q) ||
      (c.card_number ?? '').includes(q) ||
      (c.rrn ?? '').toLowerCase().includes(q)
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter
    const matchesMerchant = merchantFilter === 'all' || c.merchant_name === merchantFilter
    const caseDate = c.created_at.slice(0, 10)
    const matchesDateFrom = !dateFrom || caseDate >= dateFrom
    const matchesDateTo = !dateTo || caseDate <= dateTo
    return matchesSearch && matchesStatus && matchesMerchant && matchesDateFrom && matchesDateTo
  })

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

  function exportCSV() {
    const headers = [
      'Transaction ID', 'Client Tx ID', 'Merchant', 'Merchant ID',
      'Amount', 'Chargeback Amount', 'Status', 'Acquiring Bank', 'MID',
      'Card Number', 'RRN', 'Approval Code', 'Issuing Bank', 'Card Country',
      'Card Type', 'Card Brand', 'Transaction Date', 'Chargeback Date',
      'Chargeback Code', 'Chargeback Reason', 'Created At',
    ]
    const rows = filtered.map((c) => [
      c.transaction_id,
      c.client_transaction_id ?? '',
      c.merchant_name,
      c.merchant_id ?? '',
      c.amount,
      c.chargeback_amount ?? '',
      CASE_STATUS_LABELS[c.status],
      c.acquiring_bank,
      c.mid ?? '',
      c.card_number ?? '',
      c.rrn ?? '',
      c.approval_code ?? '',
      c.issuing_bank ?? '',
      c.card_country ?? '',
      c.card_type ?? '',
      c.card_brand ?? '',
      c.transaction_date,
      c.chargeback_date ?? '',
      c.chargeback_code ?? '',
      c.chargeback_reason ?? '',
      c.created_at,
    ])
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `chargeback-cases-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            placeholder="Search transaction ID, client tx ID, card..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? 'all')}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {(Object.entries(CASE_STATUS_LABELS) as [CaseStatus, string][]).map(([val, label]) => (
              <SelectItem key={val} value={val}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={merchantFilter} onValueChange={(v) => setMerchantFilter(v ?? 'all')}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All merchants" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All merchants</SelectItem>
            {merchants.map((m) => (
              <SelectItem key={m} value={m}>{m}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background text-slate-700"
          title="From date"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background text-slate-700"
          title="To date"
        />

        <Button variant="outline" size="sm" onClick={exportCSV} className="h-10">
          <Download className="w-4 h-4 mr-1" /> Export CSV
        </Button>
      </div>

      <p className="text-xs text-slate-400">{filtered.length} of {cases.length} cases</p>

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
                      {c.client_transaction_id && (
                        <p className="text-xs text-slate-400 font-mono mt-0.5">{c.client_transaction_id}</p>
                      )}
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
