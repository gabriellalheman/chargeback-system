import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { deductMerchantBalance } from '@/lib/pivot-api'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: caseData, error: caseError } = await supabase
    .from('chargeback_cases')
    .select('*')
    .eq('id', id)
    .single()

  if (caseError || !caseData) {
    return NextResponse.json({ error: 'Case not found' }, { status: 404 })
  }

  if (caseData.balance_deducted) {
    return NextResponse.json({ error: 'Balance already deducted for this case' }, { status: 400 })
  }

  if (!caseData.merchant_id) {
    return NextResponse.json({ error: 'Merchant ID is required' }, { status: 400 })
  }

  const amount = caseData.chargeback_amount ?? caseData.amount

  const result = await deductMerchantBalance({
    merchantId: caseData.merchant_id,
    referenceId: caseData.invoice_number ?? `CB-${caseData.id.slice(0, 8)}`,
    debit: amount,
    remarks: `Chargeback deduction — ${caseData.transaction_id}`,
    createdBy: user.email!,
  })

  if (!result.success) {
    return NextResponse.json({ error: result.error }, { status: 500 })
  }

  await supabase
    .from('chargeback_cases')
    .update({
      balance_deducted: true,
      balance_deducted_at: new Date().toISOString(),
      deduction_reference_id: caseData.invoice_number ?? `CB-${caseData.id.slice(0, 8)}`,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)

  await supabase.from('audit_logs').insert({
    case_id: id,
    action: 'balance_deducted',
    new_value: `IDR ${amount.toLocaleString('id-ID')} deducted from ${caseData.merchant_name}`,
    performed_by: user.id,
    performed_by_email: user.email,
  })

  return NextResponse.json({ success: true })
}
