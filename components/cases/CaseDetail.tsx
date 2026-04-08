'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChargebackCase, CaseEvidence, AuditLog, CaseStatus, CASE_STATUS_LABELS, CASE_STATUS_COLORS } from '@/types'
import { formatCurrency, formatDate, formatDateTime, daysUntil, getDeadlineColor, generateInvoiceNumber } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { toast } from 'sonner'
import Link from 'next/link'
import {
  ExternalLink, Upload, FileText, Clock, CheckCircle, XCircle,
  Download, Pencil, Copy, AlertTriangle
} from 'lucide-react'

interface Props {
  caseData: ChargebackCase
  evidence: CaseEvidence[]
  auditLogs: AuditLog[]
  userEmail: string
  userId: string
}

const STATUS_ORDER: CaseStatus[] = [
  'open', 'waiting_merchant', 'waiting_bank', 'waiting_chargeback', 'closed_won', 'chargedback_lost'
]

function DeadlineRow({ label, date }: { label: string; date: string | null }) {
  if (!date) return null
  const days = daysUntil(date)
  return (
    <div className="flex justify-between items-center py-2 border-b border-slate-100 last:border-0">
      <span className="text-sm text-slate-600">{label}</span>
      <div className="text-right">
        <span className="text-sm text-slate-900">{formatDate(date)}</span>
        {days !== null && (
          <span className={`text-xs ml-2 ${getDeadlineColor(days)}`}>
            {days === 0 ? '(Today)' : days < 0 ? `(${Math.abs(days)}d overdue)` : `(${days}d left)`}
          </span>
        )}
      </div>
    </div>
  )
}

export default function CaseDetail({ caseData: initial, evidence: initialEvidence, auditLogs: initialLogs, userEmail, userId }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [caseData, setCaseData] = useState(initial)
  const [evidence, setEvidence] = useState(initialEvidence)
  const [auditLogs, setAuditLogs] = useState(initialLogs)
  const [statusLoading, setStatusLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [deducting, setDeducting] = useState(false)

  const shareUrl = `${window.location.origin}/share/${caseData.share_token}`

  async function updateStatus(newStatus: CaseStatus) {
    setStatusLoading(true)
    const old = caseData.status

    const { error } = await supabase
      .from('chargeback_cases')
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', caseData.id)

    if (error) {
      toast.error(error.message)
      setStatusLoading(false)
      return
    }

    // Audit log
    await supabase.from('audit_logs').insert({
      case_id: caseData.id,
      action: 'status_changed',
      old_value: CASE_STATUS_LABELS[old],
      new_value: CASE_STATUS_LABELS[newStatus],
      performed_by: userId,
      performed_by_email: userEmail,
    })

    setCaseData((prev) => ({ ...prev, status: newStatus }))

    // Reload audit logs
    const { data: logs } = await supabase
      .from('audit_logs')
      .select('*')
      .eq('case_id', caseData.id)
      .order('created_at', { ascending: false })
    setAuditLogs(logs ?? [])

    // If marked as lost, auto-generate invoice
    if (newStatus === 'chargedback_lost' && !caseData.invoice_number) {
      await generateInvoice()
    }

    toast.success(`Status updated to ${CASE_STATUS_LABELS[newStatus]}`)
    setStatusLoading(false)
  }

  async function generateInvoice() {
    const invoiceNumber = generateInvoiceNumber()
    await supabase
      .from('chargeback_cases')
      .update({ invoice_number: invoiceNumber, invoice_generated_at: new Date().toISOString() })
      .eq('id', caseData.id)
    setCaseData((prev) => ({ ...prev, invoice_number: invoiceNumber, invoice_generated_at: new Date().toISOString() }))
    toast.success(`Invoice ${invoiceNumber} generated`)
  }

  async function handleDeductBalance() {
    if (!caseData.merchant_id) {
      toast.error('Merchant ID is required for balance deduction. Edit the case to add it.')
      return
    }
    setDeducting(true)
    const res = await fetch(`/api/cases/${caseData.id}/deduct`, { method: 'POST' })
    const json = await res.json()
    if (!res.ok) {
      toast.error(json.error ?? 'Deduction failed')
    } else {
      setCaseData((prev) => ({ ...prev, balance_deducted: true, balance_deducted_at: new Date().toISOString() }))
      toast.success('Balance deducted successfully')
    }
    setDeducting(false)
  }

  async function handleEvidenceUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)

    const path = `${caseData.id}/${Date.now()}-${file.name}`
    const { error: uploadError } = await supabase.storage.from('evidence').upload(path, file)

    if (uploadError) {
      toast.error(uploadError.message)
      setUploading(false)
      return
    }

    const { data: { publicUrl } } = supabase.storage.from('evidence').getPublicUrl(path)

    const { data: newEvidence, error: dbError } = await supabase
      .from('case_evidence')
      .insert({
        case_id: caseData.id,
        file_name: file.name,
        file_url: publicUrl,
        file_size: file.size,
        uploaded_by: 'internal',
        uploader_id: userId,
        uploader_name: userEmail,
      })
      .select()
      .single()

    if (dbError) {
      toast.error(dbError.message)
    } else {
      setEvidence((prev) => [newEvidence, ...prev])
      toast.success('Evidence uploaded')
    }
    setUploading(false)
    e.target.value = ''
  }

  async function downloadInvoice() {
    const res = await fetch(`/api/cases/${caseData.id}/invoice`)
    if (!res.ok) {
      toast.error('Failed to generate invoice')
      return
    }
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${caseData.invoice_number ?? 'invoice'}.pdf`
    a.click()
    URL.revokeObjectURL(url)
  }

  function copyShareLink() {
    navigator.clipboard.writeText(shareUrl)
    toast.success('Share link copied to clipboard')
  }

  const isResolved = caseData.status === 'closed_won' || caseData.status === 'chargedback_lost'

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <Link href="/cases" className="text-slate-400 hover:text-slate-600 text-sm">← Cases</Link>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 font-mono">{caseData.client_transaction_id ?? caseData.transaction_id}</h1>
          <p className="text-slate-500 text-sm mt-1">{caseData.merchant_name} · {formatDate(caseData.created_at)}</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/cases/${caseData.id}/edit`}>
            <Button variant="outline" size="sm">
              <Pencil className="w-4 h-4 mr-1" /> Edit
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={copyShareLink}>
            <Copy className="w-4 h-4 mr-1" /> Share Link
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Left column */}
        <div className="col-span-2 space-y-6">
          {/* Status */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${CASE_STATUS_COLORS[caseData.status]}`}>
                  {CASE_STATUS_LABELS[caseData.status]}
                </span>
                {!isResolved && (
                  <Select value={caseData.status} onValueChange={(v) => updateStatus(v as CaseStatus)} disabled={statusLoading}>
                    <SelectTrigger className="w-56">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_ORDER.map((s) => (
                        <SelectItem key={s} value={s}>{CASE_STATUS_LABELS[s]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* Status timeline */}
              <div className="flex items-center gap-1 mt-2">
                {STATUS_ORDER.slice(0, 4).map((s, i) => {
                  const currentIndex = STATUS_ORDER.indexOf(caseData.status)
                  const stepIndex = STATUS_ORDER.indexOf(s)
                  const isActive = stepIndex === currentIndex
                  const isDone = stepIndex < currentIndex && !['closed_won', 'chargedback_lost'].includes(caseData.status)
                  return (
                    <div key={s} className="flex items-center flex-1">
                      <div className={`w-3 h-3 rounded-full flex-shrink-0 ${isActive ? 'bg-blue-500' : isDone ? 'bg-green-400' : 'bg-slate-200'}`} />
                      {i < 3 && <div className={`h-0.5 flex-1 ${isDone || isActive ? 'bg-green-200' : 'bg-slate-200'}`} />}
                    </div>
                  )
                })}
                <div className={`w-3 h-3 rounded-full flex-shrink-0 ml-1 ${caseData.status === 'closed_won' ? 'bg-green-500' : caseData.status === 'chargedback_lost' ? 'bg-red-500' : 'bg-slate-200'}`} />
              </div>
              <div className="flex justify-between text-xs text-slate-400 mt-1">
                <span>Open</span>
                <span>Waiting Merchant</span>
                <span>Waiting Bank</span>
                <span>Waiting CB</span>
                <span className={caseData.status === 'closed_won' ? 'text-green-600' : caseData.status === 'chargedback_lost' ? 'text-red-600' : ''}>
                  {caseData.status === 'chargedback_lost' ? 'Lost' : 'Won'}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Transaction details */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Transaction Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
                <div><span className="text-slate-500">Client Transaction ID</span><p className="font-mono font-medium">{caseData.client_transaction_id ?? caseData.transaction_id}</p></div>
                <div><span className="text-slate-500">Transaction Date</span><p className="font-medium">{formatDate(caseData.transaction_date)}</p></div>
                <div><span className="text-slate-500">Type</span><p className="font-medium capitalize">{caseData.transaction_type.replace('_', ' ')}</p></div>
                <div><span className="text-slate-500">Amount</span><p className="font-medium">{formatCurrency(caseData.amount)}</p></div>
                <div><span className="text-slate-500">Merchant</span><p className="font-medium">{caseData.merchant_name}</p></div>
                <div><span className="text-slate-500">Acquiring Bank</span><p className="font-medium">{caseData.acquiring_bank}</p></div>
                {caseData.mid && <div><span className="text-slate-500">MID</span><p className="font-mono font-medium">{caseData.mid}</p></div>}
                {caseData.card_number && <div><span className="text-slate-500">Card Number</span><p className="font-mono font-medium">{caseData.card_number}</p></div>}
                {caseData.rrn && <div><span className="text-slate-500">RRN</span><p className="font-mono font-medium">{caseData.rrn}</p></div>}
                {caseData.approval_code && <div><span className="text-slate-500">Approval Code</span><p className="font-mono font-medium">{caseData.approval_code}</p></div>}
                {caseData.issuing_bank && <div><span className="text-slate-500">Issuing Bank</span><p className="font-medium">{caseData.issuing_bank}</p></div>}
                {caseData.card_country && <div><span className="text-slate-500">Card Country</span><p className="font-medium">{caseData.card_country}</p></div>}
                {caseData.card_type && <div><span className="text-slate-500">Card Type</span><p className="font-medium capitalize">{caseData.card_type}</p></div>}
              </div>
            </CardContent>
          </Card>

          {/* Chargeback details */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Chargeback Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
                {caseData.chargeback_date && <div><span className="text-slate-500">Chargeback Date</span><p className="font-medium">{formatDate(caseData.chargeback_date)}</p></div>}
                {caseData.chargeback_code && <div><span className="text-slate-500">Code</span><p className="font-medium">{caseData.chargeback_code}</p></div>}
                {caseData.chargeback_reason && <div className="col-span-2"><span className="text-slate-500">Reason</span><p className="font-medium">{caseData.chargeback_reason}</p></div>}
                {caseData.chargeback_amount && <div><span className="text-slate-500">Chargeback Amount</span><p className="font-medium text-red-600">{formatCurrency(caseData.chargeback_amount)}</p></div>}
              </div>
              {!caseData.chargeback_date && !caseData.chargeback_code && (
                <p className="text-sm text-slate-400">No chargeback details entered yet.</p>
              )}
            </CardContent>
          </Card>

          {/* Evidence */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center justify-between">
                <span>Evidence ({evidence.length})</span>
                <label className="cursor-pointer">
                  <input type="file" className="hidden" onChange={handleEvidenceUpload} />
                  <Button variant="outline" size="sm" disabled={uploading}>
                    <Upload className="w-4 h-4 mr-1" />{uploading ? 'Uploading...' : 'Upload'}
                  </Button>
                </label>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {evidence.length === 0 ? (
                <p className="text-sm text-slate-400">No evidence uploaded yet.</p>
              ) : (
                <div className="space-y-2">
                  {evidence.map((e) => (
                    <div key={e.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-slate-400" />
                        <div>
                          <p className="text-sm font-medium text-slate-900">{e.file_name}</p>
                          <p className="text-xs text-slate-400">
                            {e.uploaded_by === 'merchant' ? '🏪 Merchant' : '🔒 Internal'} · {e.uploader_name} · {formatDateTime(e.created_at)}
                          </p>
                        </div>
                      </div>
                      <a href={e.file_url} target="_blank" rel="noopener noreferrer">
                        <Button variant="ghost" size="sm">
                          <ExternalLink className="w-4 h-4" />
                        </Button>
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Audit trail */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Audit Trail</CardTitle>
            </CardHeader>
            <CardContent>
              {auditLogs.length === 0 ? (
                <p className="text-sm text-slate-400">No activity yet.</p>
              ) : (
                <div className="space-y-3">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="flex gap-3">
                      <div className="w-2 h-2 rounded-full bg-slate-300 mt-2 flex-shrink-0" />
                      <div>
                        <p className="text-sm text-slate-900">
                          <span className="font-medium">{log.performed_by_email ?? 'System'}</span>{' '}
                          {log.action === 'status_changed'
                            ? `changed status from "${log.old_value}" to "${log.new_value}"`
                            : log.action === 'created'
                            ? 'created this case'
                            : log.action === 'updated'
                            ? 'updated case details'
                            : log.action === 'balance_deducted'
                            ? 'deducted balance from merchant'
                            : log.action}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">{formatDateTime(log.created_at)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right column */}
        <div className="space-y-6">
          {/* Deadlines */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="w-4 h-4" /> Deadlines
              </CardTitle>
            </CardHeader>
            <CardContent>
              <DeadlineRow label="Merchant Response" date={caseData.deadline_merchant_response} />
              <DeadlineRow label="Pivot → Bank" date={caseData.deadline_pivot_response} />
              <DeadlineRow label="Chargeback" date={caseData.deadline_chargeback} />
              <DeadlineRow label="Arbitration" date={caseData.arbitration_date} />
              {!caseData.deadline_merchant_response && !caseData.deadline_pivot_response &&
               !caseData.deadline_chargeback && !caseData.arbitration_date && (
                <p className="text-sm text-slate-400">No deadlines set.</p>
              )}
            </CardContent>
          </Card>

          {/* Financial settlement */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Financial Settlement</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {caseData.status === 'chargedback_lost' ? (
                <>
                  <div>
                    <p className="text-xs text-slate-500">Chargeback Amount</p>
                    <p className="font-semibold text-red-600 text-lg">
                      {formatCurrency(caseData.chargeback_amount ?? caseData.amount)}
                    </p>
                  </div>

                  {caseData.invoice_number ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-green-500" />
                        <div>
                          <p className="text-sm font-medium">{caseData.invoice_number}</p>
                          <p className="text-xs text-slate-400">Generated {formatDate(caseData.invoice_generated_at)}</p>
                        </div>
                      </div>
                      <Button variant="outline" size="sm" className="w-full" onClick={downloadInvoice}>
                        <Download className="w-4 h-4 mr-1" /> Download Invoice
                      </Button>
                    </div>
                  ) : (
                    <Button variant="outline" size="sm" className="w-full" onClick={generateInvoice}>
                      Generate Invoice
                    </Button>
                  )}

                  <Separator />

                  {caseData.balance_deducted ? (
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      <div>
                        <p className="text-sm font-medium text-green-700">Balance Deducted</p>
                        <p className="text-xs text-slate-400">{formatDate(caseData.balance_deducted_at)}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {!caseData.merchant_id && (
                        <div className="flex items-start gap-2 p-2 bg-yellow-50 rounded text-xs text-yellow-700">
                          <AlertTriangle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                          Add Merchant ID to the case to enable balance deduction.
                        </div>
                      )}
                      <Button
                        size="sm"
                        className="w-full"
                        variant="destructive"
                        onClick={handleDeductBalance}
                        disabled={deducting || !caseData.merchant_id}
                      >
                        {deducting ? 'Deducting...' : 'Deduct Balance'}
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm text-slate-400">
                  Settlement options appear when case is marked as <em>Chargedback (Lost)</em>.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Share link */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Merchant Share Link</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-slate-500">
                Share this link with the merchant so they can view the case and upload evidence — no login required.
              </p>
              <div className="flex gap-2">
                <input
                  readOnly
                  value={shareUrl}
                  className="flex-1 text-xs bg-slate-50 border border-slate-200 rounded px-2 py-1.5 font-mono truncate"
                />
                <Button variant="outline" size="sm" onClick={copyShareLink}>
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Notes */}
          {caseData.notes && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Internal Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-slate-700 whitespace-pre-wrap">{caseData.notes}</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
