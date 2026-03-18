import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { ChargebackCase, CaseEvidence, AuditLog } from '@/types'
import CaseDetail from '@/components/cases/CaseDetail'

export default async function CasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const [{ data: caseData }, { data: evidence }, { data: auditLogs }, { data: { user } }] = await Promise.all([
    supabase.from('chargeback_cases').select('*').eq('id', id).single(),
    supabase.from('case_evidence').select('*').eq('case_id', id).order('created_at', { ascending: false }),
    supabase.from('audit_logs').select('*').eq('case_id', id).order('created_at', { ascending: false }),
    supabase.auth.getUser(),
  ])

  if (!caseData) notFound()

  return (
    <CaseDetail
      caseData={caseData as ChargebackCase}
      evidence={(evidence ?? []) as CaseEvidence[]}
      auditLogs={(auditLogs ?? []) as AuditLog[]}
      userEmail={user?.email ?? ''}
      userId={user?.id ?? ''}
    />
  )
}
