import { createClient } from '@/lib/supabase/server'
import { ChargebackCase } from '@/types'
import DashboardClient from '@/components/dashboard/DashboardClient'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: cases = [] } = await supabase
    .from('chargeback_cases')
    .select('*')
    .order('created_at', { ascending: false })

  return <DashboardClient cases={(cases ?? []) as ChargebackCase[]} />
}
