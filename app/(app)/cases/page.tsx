import { createClient } from '@/lib/supabase/server'
import { ChargebackCase, CaseStatus, CASE_STATUS_LABELS, CASE_STATUS_COLORS } from '@/types'
import { formatCurrency, formatDate, daysUntil, getDeadlineColor } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { PlusCircle } from 'lucide-react'
import CasesTable from '@/components/cases/CasesTable'

export default async function CasesPage() {
  const supabase = await createClient()
  const { data: cases = [] } = await supabase
    .from('chargeback_cases')
    .select('*')
    .order('created_at', { ascending: false })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Cases</h1>
          <p className="text-slate-500 text-sm mt-1">{cases?.length ?? 0} total cases</p>
        </div>
        <Link href="/cases/new">
          <Button>
            <PlusCircle className="w-4 h-4 mr-2" />
            New Case
          </Button>
        </Link>
      </div>

      <CasesTable cases={(cases ?? []) as ChargebackCase[]} />
    </div>
  )
}
