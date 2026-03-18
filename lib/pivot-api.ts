const PIVOT_API_URL = process.env.PIVOT_API_URL!
const PIVOT_API_KEY = process.env.PIVOT_API_KEY!

export interface DeductionPayload {
  merchantId: string
  referenceId: string
  debit: number
  remarks: string
  createdBy: string
}

export interface DeductionResult {
  success: boolean
  error?: string
  data?: unknown
}

export async function deductMerchantBalance(payload: DeductionPayload): Promise<DeductionResult> {
  try {
    const res = await fetch(PIVOT_API_URL, {
      method: 'POST',
      headers: {
        'X-CRM-KEY': PIVOT_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        merchantId: payload.merchantId,
        referenceId: payload.referenceId,
        balanceType: 'PAYOUT_BALANCE',
        currency: 'IDR',
        debit: payload.debit,
        credit: 0,
        remarks: payload.remarks,
        createdBy: payload.createdBy,
      }),
    })

    if (!res.ok) {
      const text = await res.text()
      return { success: false, error: `API error ${res.status}: ${text}` }
    }

    const data = await res.json()
    return { success: true, data }
  } catch (err) {
    return { success: false, error: String(err) }
  }
}
