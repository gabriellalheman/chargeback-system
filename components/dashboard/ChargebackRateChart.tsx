'use client'

import { ChargebackCase } from '@/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { format, parseISO, startOfMonth } from 'date-fns'

export default function ChargebackRateChart({ cases }: { cases: ChargebackCase[] }) {
  // Group by month
  const monthMap: Record<string, { won: number; lost: number; open: number }> = {}

  for (const c of cases) {
    const month = format(startOfMonth(parseISO(c.created_at)), 'MMM yyyy')
    if (!monthMap[month]) monthMap[month] = { won: 0, lost: 0, open: 0 }
    if (c.status === 'closed_won') monthMap[month].won++
    else if (c.status === 'chargedback_lost') monthMap[month].lost++
    else monthMap[month].open++
  }

  const data = Object.entries(monthMap).map(([month, vals]) => ({ month, ...vals }))

  if (data.length === 0) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Cases by Month</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
            <XAxis dataKey="month" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="open" name="Active" fill="#94a3b8" radius={[3, 3, 0, 0]} />
            <Bar dataKey="won" name="Won" fill="#22c55e" radius={[3, 3, 0, 0]} />
            <Bar dataKey="lost" name="Lost" fill="#ef4444" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}
