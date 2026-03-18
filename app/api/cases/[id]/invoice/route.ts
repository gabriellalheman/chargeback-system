import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { renderToBuffer } from '@react-pdf/renderer'
import { InvoiceDocument } from '@/lib/pdf/invoice'
import { ChargebackCase } from '@/types'
import { createElement } from 'react'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: caseData } = await supabase
    .from('chargeback_cases')
    .select('*')
    .eq('id', id)
    .single()

  if (!caseData) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const invoiceNumber = caseData.invoice_number ?? `INV-CB-${id.slice(0, 8).toUpperCase()}`

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const buffer = await renderToBuffer(
    createElement(InvoiceDocument, {
      caseData: caseData as ChargebackCase,
      invoiceNumber,
    }) as any
  )

  return new NextResponse(buffer as unknown as BodyInit, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${invoiceNumber}.pdf"`,
    },
  })
}
