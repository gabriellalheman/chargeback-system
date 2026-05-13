import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const FDS_API_BASE = 'https://api.pivot-payment.com/backend-portal/crm/v1/fds/update'
const METABASE_URL = process.env.METABASE_URL!
const METABASE_API_KEY = process.env.METABASE_API_KEY!
const CF_CLIENT_ID = process.env.CF_ACCESS_CLIENT_ID!
const CF_CLIENT_SECRET = process.env.CF_ACCESS_CLIENT_SECRET!
const PIVOT_API_KEY = process.env.PIVOT_API_KEY!

// [Prod] Backend Portal database ID in Metabase
const BACKEND_PORTAL_DB_ID = 2

async function getAccountTransactionUuid(paymentUuid: string): Promise<string | null> {
  const res = await fetch(`${METABASE_URL}/api/dataset`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-KEY': METABASE_API_KEY,
      'CF-Access-Client-Id': CF_CLIENT_ID,
      'CF-Access-Client-Secret': CF_CLIENT_SECRET,
    },
    body: JSON.stringify({
      database: BACKEND_PORTAL_DB_ID,
      type: 'native',
      native: {
        query: 'SELECT uuid FROM account_transactions WHERE reference_id = {{reference_id}} LIMIT 1',
        'template-tags': {
          reference_id: {
            name: 'reference_id',
            'display-name': 'Reference ID',
            type: 'text',
            required: true,
          },
        },
      },
      parameters: [
        {
          type: 'category',
          target: ['variable', ['template-tag', 'reference_id']],
          value: paymentUuid,
        },
      ],
    }),
  })

  if (!res.ok) return null

  const json = await res.json()
  const rows = json?.data?.rows
  if (!Array.isArray(rows) || rows.length === 0) return null

  return rows[0][0] ?? null
}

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

  // Step 1: resolve account_transaction UUID from Metabase
  const accountTransactionUuid = await getAccountTransactionUuid(caseData.transaction_id)
  if (!accountTransactionUuid) {
    await supabase.from('audit_logs').insert({
      case_id: id,
      action: 'fds_update_failed',
      new_value: `Metabase lookup failed — no account_transaction found for reference_id: ${caseData.transaction_id}`,
      performed_by: user.id,
      performed_by_email: user.email,
    })
    return NextResponse.json(
      { error: `account_transactions record not found for reference_id: ${caseData.transaction_id}` },
      { status: 404 }
    )
  }

  // Step 2: call FDS update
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
