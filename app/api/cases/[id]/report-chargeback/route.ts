import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const FDS_API_BASE = 'https://api.pivot-payment.com/backend-portal/crm/v1/fds/update'
const PIVOT_API_KEY = process.env.PIVOT_API_KEY!

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: caseData, error: caseError } = await supabase
    .from('chargeback_cases')
    .select('transaction_id, chargeback_reason, fraud_type')
    .eq('id', id)
    .single()

  if (caseError || !caseData) {
    return NextResponse.json({ error: 'Case not found' }, { status: 404 })
  }

  if (!caseData.transaction_id) {
    return NextResponse.json({ error: 'No payment UUID on case — cannot look up account transaction' }, { status: 400 })
  }

  // paymentUuid from the Pivot CRM API is the account_transaction UUID directly
  const accountTransactionUuid = caseData.transaction_id

  // Call FDS update
  const fdsRes = await fetch(`${FDS_API_BASE}/${accountTransactionUuid}`, {
    method: 'PATCH',
    headers: {
      'X-CRM-KEY': PIVOT_API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      agentCode: user.email,
      isFraud: true,
      note: caseData.chargeback_reason ?? '',
      fraudType: caseData.fraud_type ?? 'payment risk',
      payment: {
        chargebackStatus: 'opened',
      },
    }),
  })

  const fdsBody = await fdsRes.text()

  if (!fdsRes.ok) {
    await supabase.from('audit_logs').insert({
      case_id: id,
      action: 'fds_update_failed',
      new_value: `FDS error ${fdsRes.status}: ${fdsBody}`,
      performed_by: user.id,
      performed_by_email: user.email,
    })
    return NextResponse.json({ error: `FDS API error ${fdsRes.status}: ${fdsBody}` }, { status: 502 })
  }

  await supabase.from('audit_logs').insert({
    case_id: id,
    action: 'fds_chargeback_reported',
    new_value: `Reported to FDS — account_transaction: ${accountTransactionUuid}, fraudType: ${caseData.fraud_type}`,
    performed_by: user.id,
    performed_by_email: user.email,
  })

  return NextResponse.json({ success: true, accountTransactionUuid })
}
