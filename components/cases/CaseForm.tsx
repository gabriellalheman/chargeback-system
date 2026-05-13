'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'
import { ChargebackCase } from '@/types'
import { CHARGEBACK_CODES, CARD_BRANDS, CardBrand } from '@/lib/chargeback-codes'
import { Search, CheckCircle } from 'lucide-react'

interface Props {
  existing?: ChargebackCase
}

export default function CaseForm({ existing }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [loading, setLoading] = useState(false)
  const [lookupId, setLookupId] = useState('')
  const [lookupLoading, setLookupLoading] = useState(false)
  const [lookupDone, setLookupDone] = useState(false)

  const [form, setForm] = useState({
    transaction_id: existing?.transaction_id ?? '',
    client_transaction_id: existing?.client_transaction_id ?? '',
    transaction_date: existing?.transaction_date ?? '',
    transaction_type: existing?.transaction_type ?? ('card' as string),
    merchant_name: existing?.merchant_name ?? '',
    merchant_id: existing?.merchant_id ?? '',
    amount: existing?.amount?.toString() ?? '',
    acquiring_bank: existing?.acquiring_bank ?? '',
    // Card-specific
    card_brand: existing?.card_brand ?? '',
    mid: existing?.mid ?? '',
    card_number: existing?.card_number ?? '',
    rrn: existing?.rrn ?? '',
    approval_code: existing?.approval_code ?? '',
    issuing_bank: existing?.issuing_bank ?? '',
    card_country: existing?.card_country ?? '',
    card_type: existing?.card_type ?? '',
    // Chargeback details
    chargeback_date: existing?.chargeback_date ?? '',
    chargeback_code: existing?.chargeback_code ?? '',
    chargeback_reason: existing?.chargeback_reason ?? '',
    chargeback_amount: existing?.chargeback_amount?.toString() ?? '',
    // Deadlines
    deadline_merchant_response: existing?.deadline_merchant_response ?? '',
    deadline_pivot_response: existing?.deadline_pivot_response ?? '',
    deadline_chargeback: existing?.deadline_chargeback ?? '',
    arbitration_date: existing?.arbitration_date ?? '',
    // FDS
    fraud_type: existing?.fraud_type ?? '',
    // Notes
    notes: existing?.notes ?? '',
  })

  function set(field: string, value: string | null) {
    setForm((prev) => ({ ...prev, [field]: value ?? '' }))
  }

  // When a chargeback code is selected, auto-fill the reason
  function selectChargebackCode(code: string) {
    const brand = form.card_brand as CardBrand
    const match = CHARGEBACK_CODES[brand]?.find((c) => c.code === code)
    setForm((prev) => ({
      ...prev,
      chargeback_code: code,
      chargeback_reason: match?.reason ?? prev.chargeback_reason,
    }))
  }

  // When card brand changes, reset chargeback code + reason
  function selectCardBrand(brand: string) {
    setForm((prev) => ({
      ...prev,
      card_brand: brand,
      chargeback_code: '',
      chargeback_reason: '',
    }))
  }

  async function handleLookup() {
    if (!lookupId.trim()) return
    setLookupLoading(true)
    setLookupDone(false)

    const res = await fetch(`/api/transactions/lookup?clientTransactionId=${encodeURIComponent(lookupId.trim())}`)
    const data = await res.json()

    if (!res.ok) {
      toast.error(data.error ?? 'Transaction not found')
      setLookupLoading(false)
      return
    }

    // Auto-fill all fields returned from the API
    setForm((prev) => ({
      ...prev,
      transaction_id: data.transaction_id ?? prev.transaction_id,
      client_transaction_id: data.client_transaction_id ?? prev.client_transaction_id,
      transaction_date: data.transaction_date ?? prev.transaction_date,
      amount: data.amount?.toString() ?? prev.amount,
      mid: data.mid ?? prev.mid,
      card_number: data.card_number ?? prev.card_number,
      approval_code: data.approval_code ?? prev.approval_code,
      rrn: data.rrn ?? prev.rrn,
      issuing_bank: data.issuing_bank ?? prev.issuing_bank,
      card_country: data.card_country ?? prev.card_country,
      card_type: data.card_type ?? prev.card_type,
      card_brand: data.card_brand ?? prev.card_brand,
      // Reset chargeback code/reason if brand changed
      chargeback_code: '',
      chargeback_reason: '',
    }))

    setLookupDone(true)
    toast.success('Transaction found — fields auto-filled')
    setLookupLoading(false)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (form.transaction_id && !form.fraud_type) {
      toast.error('Select a Fraud Type — it is required for FDS reporting')
      return
    }

    setLoading(true)

    const { data: { user } } = await supabase.auth.getUser()

    const { fraud_type, ...formRest } = form
    const payload = {
      ...formRest,
      transaction_id: form.transaction_id || form.client_transaction_id,
      amount: parseFloat(form.amount),
      chargeback_amount: form.chargeback_amount ? parseFloat(form.chargeback_amount) : null,
      client_transaction_id: form.client_transaction_id || null,
      merchant_id: form.merchant_id || null,
      card_brand: form.card_brand || null,
      mid: form.mid || null,
      card_number: form.card_number || null,
      rrn: form.rrn || null,
      approval_code: form.approval_code || null,
      issuing_bank: form.issuing_bank || null,
      card_country: form.card_country || null,
      card_type: form.card_type || null,
      chargeback_date: form.chargeback_date || null,
      chargeback_code: form.chargeback_code || null,
      chargeback_reason: form.chargeback_reason || null,
      ...(fraud_type ? { fraud_type: fraud_type as 'payment risk' | 'friendly fraud' } : {}),
      deadline_merchant_response: form.deadline_merchant_response || null,
      deadline_pivot_response: form.deadline_pivot_response || null,
      deadline_chargeback: form.deadline_chargeback || null,
      arbitration_date: form.arbitration_date || null,
      notes: form.notes || null,
      created_by: user?.id,
    }

    if (existing) {
      const { error } = await supabase
        .from('chargeback_cases')
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq('id', existing.id)

      if (error) {
        toast.error(error.message)
        setLoading(false)
        return
      }

      await supabase.from('audit_logs').insert({
        case_id: existing.id,
        action: 'updated',
        performed_by: user?.id,
        performed_by_email: user?.email,
      })

      toast.success('Case updated')
      router.push(`/cases/${existing.id}`)
    } else {
      const { data, error } = await supabase
        .from('chargeback_cases')
        .insert(payload)
        .select()
        .single()

      if (error || !data) {
        toast.error(error?.message ?? 'Failed to create case')
        setLoading(false)
        return
      }

      await supabase.from('audit_logs').insert({
        case_id: data.id,
        action: 'created',
        new_value: `Case created for ${form.merchant_name}`,
        performed_by: user?.id,
        performed_by_email: user?.email,
      })

      toast.success('Case created')

      // Fire FDS chargeback report (non-blocking — card cases with a payment UUID only)
      if (form.transaction_id) {
        fetch(`/api/cases/${data.id}/report-chargeback`, { method: 'POST' })
          .then(async (r) => {
            if (!r.ok) {
              const json = await r.json().catch(() => ({}))
              toast.warning(`Case saved, but FDS update failed: ${json.error ?? r.status}`)
            } else {
              toast.success('Chargeback reported to FDS')
            }
          })
          .catch(() => toast.warning('Case saved, but FDS update could not be sent'))
      }

      router.push(`/cases/${data.id}`)
    }
  }

  const isCard = form.transaction_type === 'card'
  const selectedBrand = form.card_brand as CardBrand
  const availableCodes = selectedBrand ? CHARGEBACK_CODES[selectedBrand] ?? [] : []

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Card transaction lookup — shown first for new card cases */}
      {isCard && !existing && (
        <Card className="border-blue-100 bg-blue-50/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-base text-blue-800">Look Up Card Transaction</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-blue-600">
              Enter the Client Transaction ID to auto-fill transaction details from Pivot.
            </p>
            <div className="flex gap-2">
              <Input
                value={lookupId}
                onChange={(e) => { setLookupId(e.target.value); setLookupDone(false) }}
                placeholder="e.g. PAPER20260317115228034421"
                className="font-mono text-sm"
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleLookup())}
              />
              <Button
                type="button"
                onClick={handleLookup}
                disabled={lookupLoading || !lookupId.trim()}
                className="shrink-0"
              >
                {lookupLoading ? 'Looking up...' : <><Search className="w-4 h-4 mr-1" />Look Up</>}
              </Button>
            </div>
            {lookupDone && (
              <div className="flex items-center gap-2 text-sm text-green-700">
                <CheckCircle className="w-4 h-4" />
                Fields auto-filled. Please fill in Merchant Name and Acquiring Bank below.
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Transaction details */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Transaction Details</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Client Transaction ID *</Label>
            <Input value={form.client_transaction_id} onChange={(e) => set('client_transaction_id', e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label>Transaction Date *</Label>
            <Input type="date" value={form.transaction_date} onChange={(e) => set('transaction_date', e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label>Transaction Type *</Label>
            <Select value={form.transaction_type ?? 'card'} onValueChange={(v) => set('transaction_type', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="card">Card</SelectItem>
                <SelectItem value="virtual_account">Virtual Account</SelectItem>
                <SelectItem value="payout">Payout</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Acquiring Bank *</Label>
            <Input value={form.acquiring_bank} onChange={(e) => set('acquiring_bank', e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label>Merchant Name *</Label>
            <Input value={form.merchant_name} onChange={(e) => set('merchant_name', e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label>Merchant ID</Label>
            <Input value={form.merchant_id} onChange={(e) => set('merchant_id', e.target.value)} placeholder="Optional" />
          </div>
          <div className="space-y-2">
            <Label>Transaction Amount (IDR) *</Label>
            <Input type="number" value={form.amount} onChange={(e) => set('amount', e.target.value)} required min={0} />
          </div>
        </CardContent>
      </Card>

      {/* Card-specific fields */}
      {isCard && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Card Details</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Card Brand</Label>
              <Select value={form.card_brand ?? ''} onValueChange={(v) => selectCardBrand(v ?? '')}>
                <SelectTrigger><SelectValue placeholder="Select brand..." /></SelectTrigger>
                <SelectContent>
                  {CARD_BRANDS.map((brand) => (
                    <SelectItem key={brand} value={brand}>{brand}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Card Type</Label>
              <Select value={form.card_type} onValueChange={(v) => set('card_type', v)}>
                <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="local">Local</SelectItem>
                  <SelectItem value="foreign">Foreign</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>MID</Label>
              <Input value={form.mid} onChange={(e) => set('mid', e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Card Number (masked)</Label>
              <Input value={form.card_number} onChange={(e) => set('card_number', e.target.value)} placeholder="e.g. 4111****1111" />
            </div>
            <div className="space-y-2">
              <Label>RRN</Label>
              <Input value={form.rrn} onChange={(e) => set('rrn', e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Approval Code</Label>
              <Input value={form.approval_code} onChange={(e) => set('approval_code', e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Issuing Bank</Label>
              <Input value={form.issuing_bank} onChange={(e) => set('issuing_bank', e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Card Country</Label>
              <Input value={form.card_country} onChange={(e) => set('card_country', e.target.value)} placeholder="e.g. Indonesia" />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Chargeback details */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Chargeback Details</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Chargeback Date</Label>
            <Input type="date" value={form.chargeback_date} onChange={(e) => set('chargeback_date', e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Chargeback Amount (IDR)</Label>
            <Input type="number" value={form.chargeback_amount} onChange={(e) => set('chargeback_amount', e.target.value)} min={0} />
          </div>

          {/* Code dropdown — only if card brand is selected */}
          <div className="space-y-2">
            <Label>
              Chargeback Code
              {!form.card_brand && isCard && (
                <span className="text-xs text-slate-400 ml-1">(select card brand first)</span>
              )}
            </Label>
            {availableCodes.length > 0 ? (
              <Select value={form.chargeback_code ?? ''} onValueChange={(v) => selectChargebackCode(v ?? '')}>
                <SelectTrigger><SelectValue placeholder="Select code..." /></SelectTrigger>
                <SelectContent>
                  {availableCodes.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.code} — {c.reason}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                value={form.chargeback_code}
                onChange={(e) => set('chargeback_code', e.target.value)}
                placeholder={isCard ? 'Select card brand to load codes' : 'e.g. 4853'}
                disabled={isCard && !form.card_brand}
              />
            )}
          </div>

          <div className="space-y-2">
            <Label>Fraud Type <span className="text-slate-400 text-xs">(required for FDS reporting)</span></Label>
            <Select value={form.fraud_type ?? ''} onValueChange={(v) => set('fraud_type', v)}>
              <SelectTrigger><SelectValue placeholder="Select fraud type..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="payment risk">Payment Risk</SelectItem>
                <SelectItem value="friendly fraud">Friendly Fraud</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Reason — auto-filled when code selected, editable */}
          <div className="space-y-2">
            <Label>
              Chargeback Reason
              {form.chargeback_code && availableCodes.length > 0 && (
                <span className="text-xs text-slate-400 ml-1">(auto-filled)</span>
              )}
            </Label>
            <Input
              value={form.chargeback_reason}
              onChange={(e) => set('chargeback_reason', e.target.value)}
              placeholder="Auto-filled when code is selected"
            />
          </div>
        </CardContent>
      </Card>

      {/* Deadlines */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Deadlines</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Merchant Response Deadline</Label>
            <Input type="date" value={form.deadline_merchant_response} onChange={(e) => set('deadline_merchant_response', e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Pivot → Bank Response Deadline</Label>
            <Input type="date" value={form.deadline_pivot_response} onChange={(e) => set('deadline_pivot_response', e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Chargeback Deadline</Label>
            <Input type="date" value={form.deadline_chargeback} onChange={(e) => set('deadline_chargeback', e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Arbitration Date</Label>
            <Input type="date" value={form.arbitration_date} onChange={(e) => set('arbitration_date', e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {/* Notes */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Internal Notes</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            value={form.notes}
            onChange={(e) => set('notes', e.target.value)}
            placeholder="Any internal notes about this case..."
            rows={3}
          />
        </CardContent>
      </Card>

      <div className="flex gap-3">
        <Button type="submit" disabled={loading}>
          {loading ? 'Saving...' : existing ? 'Save Changes' : 'Create Case'}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
