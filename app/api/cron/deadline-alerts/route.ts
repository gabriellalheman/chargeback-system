import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { checkAndSendDeadlineAlerts } from '@/lib/slack'
import { ChargebackCase } from '@/types'

// This endpoint is called daily by Vercel Cron
// Vercel Cron config is in vercel.json

export async function GET(req: NextRequest) {
  // Verify the request is from Vercel Cron or our own system
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { data: cases, error } = await supabase
    .from('chargeback_cases')
    .select('*')
    .not('status', 'in', '("closed_won","chargedback_lost")')

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  await checkAndSendDeadlineAlerts((cases ?? []) as ChargebackCase[])

  return NextResponse.json({ ok: true, checked: cases?.length ?? 0 })
}
