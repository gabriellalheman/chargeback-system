import { createClient } from '@supabase/supabase-js'
import { notFound } from 'next/navigation'
import { ChargebackCase, CaseEvidence } from '@/types'
import { formatDate, formatCurrency } from '@/lib/utils'
import ShareEvidenceUpload from '@/components/cases/ShareEvidenceUpload'

export default async function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params

  // Create client inside the function so env vars are available at runtime
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { data: caseData } = await supabase
    .from('chargeback_cases')
    .select('*')
    .eq('share_token', token)
    .single()

  if (!caseData) notFound()

  const { data: evidence } = await supabase
    .from('case_evidence')
    .select('*')
    .eq('case_id', caseData.id)
    .order('created_at', { ascending: false })

  const c = caseData as ChargebackCase

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="text-center">
          <h1 className="text-xl font-bold text-slate-900">Pivot Chargeback Case</h1>
          <p className="text-slate-500 text-sm mt-1">Please review the details and upload your evidence below</p>
        </div>

        {/* Case summary */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <h2 className="font-semibold text-slate-900">Case Details</h2>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div><p className="text-slate-500">Client Transaction ID</p><p className="font-mono font-medium">{c.transaction_id}</p></div>
            <div><p className="text-slate-500">Transaction Date</p><p className="font-medium">{formatDate(c.transaction_date)}</p></div>
            <div><p className="text-slate-500">Merchant</p><p className="font-medium">{c.merchant_name}</p></div>
            <div><p className="text-slate-500">Amount</p><p className="font-medium">{formatCurrency(c.chargeback_amount ?? c.amount)}</p></div>
            {c.chargeback_reason && (
              <div className="col-span-2"><p className="text-slate-500">Reason</p><p className="font-medium">{c.chargeback_reason}</p></div>
            )}
            {c.deadline_merchant_response && (
              <div><p className="text-slate-500">Your Response Deadline</p>
              <p className="font-medium text-red-600">{formatDate(c.deadline_merchant_response)}</p></div>
            )}
          </div>
        </div>

        {/* Existing evidence from merchant */}
        {(evidence ?? []).filter(e => e.uploaded_by === 'merchant').length > 0 && (
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="font-semibold text-slate-900 mb-3">Your Uploaded Evidence</h2>
            <div className="space-y-2">
              {(evidence as CaseEvidence[]).filter(e => e.uploaded_by === 'merchant').map(e => (
                <div key={e.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                  <span className="text-sm text-slate-700">{e.file_name}</span>
                  <a href={e.file_url} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline">View</a>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Upload form */}
        <ShareEvidenceUpload caseId={c.id} merchantName={c.merchant_name} />

        <p className="text-center text-xs text-slate-400">
          This is a secure, read-only case link provided by Pivot. If you have questions, please contact your account manager.
        </p>
      </div>
    </div>
  )
}
