export type CaseStatus =
  | 'open'
  | 'waiting_merchant'
  | 'waiting_bank'
  | 'waiting_chargeback'
  | 'closed_won'
  | 'chargedback_lost'

export const CASE_STATUS_LABELS: Record<CaseStatus, string> = {
  open: 'Open',
  waiting_merchant: 'Waiting from Merchant',
  waiting_bank: 'Waiting for Bank',
  waiting_chargeback: 'Waiting for Chargeback',
  closed_won: 'Closed (Won)',
  chargedback_lost: 'Chargedback (Lost)',
}

export const CASE_STATUS_COLORS: Record<CaseStatus, string> = {
  open: 'bg-blue-100 text-blue-800',
  waiting_merchant: 'bg-yellow-100 text-yellow-800',
  waiting_bank: 'bg-orange-100 text-orange-800',
  waiting_chargeback: 'bg-purple-100 text-purple-800',
  closed_won: 'bg-green-100 text-green-800',
  chargedback_lost: 'bg-red-100 text-red-800',
}

export type CardType = 'local' | 'foreign'
export type CardBrand = 'Visa' | 'Mastercard' | 'JCB'
export type TransactionType = 'card' | 'virtual_account' | 'payout' | 'other'

export interface ChargebackCase {
  id: string
  // Transaction details
  transaction_id: string
  client_transaction_id: string | null
  transaction_date: string
  transaction_type: TransactionType
  merchant_name: string
  merchant_id: string | null
  amount: number
  acquiring_bank: string
  // Card-specific
  mid: string | null
  card_number: string | null
  rrn: string | null
  approval_code: string | null
  issuing_bank: string | null
  card_country: string | null
  card_type: CardType | null
  card_brand: CardBrand | null
  // Chargeback details
  chargeback_date: string | null
  chargeback_code: string | null
  chargeback_reason: string | null
  chargeback_amount: number | null
  fraud_type: 'payment risk' | 'friendly fraud' | null
  // Status
  status: CaseStatus
  // Deadlines
  deadline_merchant_response: string | null
  deadline_pivot_response: string | null
  deadline_chargeback: string | null
  arbitration_date: string | null
  // Financial settlement
  invoice_number: string | null
  invoice_generated_at: string | null
  balance_deducted: boolean
  balance_deducted_at: string | null
  deduction_reference_id: string | null
  // Share
  share_token: string
  // Meta
  notes: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface CaseEvidence {
  id: string
  case_id: string
  file_name: string
  file_url: string
  file_size: number | null
  uploaded_by: 'internal' | 'merchant'
  uploader_id: string | null
  uploader_name: string | null
  created_at: string
}

export interface AuditLog {
  id: string
  case_id: string
  action: string
  old_value: string | null
  new_value: string | null
  performed_by: string | null
  performed_by_email: string | null
  created_at: string
}

export interface DashboardStats {
  total: number
  open: number
  won: number
  lost: number
  winRate: number
  totalAmountAtRisk: number
  totalAmountLost: number
  chargebackRate: number
  totalTransactions: number
}
