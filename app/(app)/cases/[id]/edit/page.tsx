import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { ChargebackCase } from '@/types'
import CaseForm from '@/components/cases/CaseForm'

export default async function EditCasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data } = await supabase.from('chargeback_cases').select('*').eq('id', id).single()
  if (!data) notFound()

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Edit Case</h1>
        <p className="text-slate-500 text-sm mt-1 font-mono">{data.transaction_id}</p>
      </div>
      <CaseForm existing={data as ChargebackCase} />
    </div>
  )
}
