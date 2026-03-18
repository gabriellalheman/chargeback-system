import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const CC_API_BASE = 'https://api.pivot-payment.com/backend-portal/crm/v1/creditcard/transaction/list'
const API_KEY = process.env.PIVOT_API_KEY!

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const clientTransactionId = req.nextUrl.searchParams.get('clientTransactionId')
  if (!clientTransactionId) return NextResponse.json({ error: 'clientTransactionId is required' }, { status: 400 })

  const params = new URLSearchParams({
    chargeFrom: '',
    chargeTo: '',
    clientTransactionId,
    page: '1',
    perPage: '100',
  })
  const res = await fetch(`${CC_API_BASE}?${params}`, {
    headers: { 'X-CRM-KEY': API_KEY },
  })

  if (!res.ok) {
    return NextResponse.json({ error: `Pivot API error: ${res.status}` }, { status: res.status })
  }

  const json = await res.json()

  // Handle various response shapes
  let tx = null
  if (Array.isArray(json)) {
    tx = json[0]
  } else if (Array.isArray(json?.data?.data)) {
    // { code, data: { data: [...] } }  ← actual Pivot shape
    tx = json.data.data[0]
  } else if (Array.isArray(json?.data)) {
    tx = json.data[0]
  } else if (Array.isArray(json?.transactions)) {
    tx = json.transactions[0]
  } else if (Array.isArray(json?.content)) {
    tx = json.content[0]
  } else if (json && typeof json === 'object' && json.paymentUuid) {
    tx = json
  } else if (json && typeof json === 'object' && json.clientTransactionId) {
    tx = json
  }

  if (!tx) return NextResponse.json({ error: 'Transaction not found', raw: json }, { status: 404 })

  // Normalize card brand to match our dropdown values
  const brandMap: Record<string, string> = {
    MASTERCARD: 'Mastercard',
    VISA: 'Visa',
    JCB: 'JCB',
  }
  const rawBrand = (tx.cardData?.cardBrand ?? '').toUpperCase()
  const cardBrand = brandMap[rawBrand] ?? rawBrand

  // Card country: prefer countryCode, fall back to issuingCountry
  const cardCountry = tx.cardData?.countryCode ?? tx.cardData?.issuingCountry ?? null

  // local if issuing country is ID, foreign otherwise
  const cardType = (tx.cardData?.countryCode ?? tx.cardData?.issuingCountry) === 'ID' ? 'local' : 'foreign'

  // Masked card number
  const cardNumber = tx.cardData?.first8Digit && tx.cardData?.last4Digit
    ? `${tx.cardData.first8Digit}****${tx.cardData.last4Digit}`
    : null

  return NextResponse.json({
    transaction_id: tx.paymentUuid,
    client_transaction_id: tx.clientTransactionId ?? null,
    transaction_date: tx.transactionDate ? tx.transactionDate.split('T')[0] : null,
    transaction_type: 'card',
    amount: tx.amount?.value ? parseFloat(tx.amount.value) : null,
    mid: tx.authorizationData?.bankMerchantId ?? null,
    card_number: cardNumber,
    approval_code: tx.authorizationData?.approvalCode ?? null,
    rrn: Array.isArray(tx.authorizationData?.acquirerTransactionId)
      ? tx.authorizationData.acquirerTransactionId[0] ?? null
      : tx.authorizationData?.acquirerTransactionId ?? null,
    issuing_bank: tx.issuingBank ?? null,
    card_country: cardCountry,
    card_type: cardType,
    card_brand: cardBrand || null,
  })
}
