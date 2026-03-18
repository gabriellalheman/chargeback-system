import { ChargebackCase } from '@/types'
import { formatDate, daysUntil } from './utils'

const WEBHOOK_URL = process.env.SLACK_WEBHOOK_URL!
const APP_URL = process.env.NEXT_PUBLIC_APP_URL!

interface DeadlineAlert {
  label: string
  date: string | null
}

function getDeadlines(c: ChargebackCase): DeadlineAlert[] {
  return [
    { label: 'Merchant Response', date: c.deadline_merchant_response },
    { label: 'Pivot → Bank Response', date: c.deadline_pivot_response },
    { label: 'Chargeback Deadline', date: c.deadline_chargeback },
    { label: 'Arbitration Date', date: c.arbitration_date },
  ]
}

export async function sendDeadlineAlert(
  caseItem: ChargebackCase,
  deadlineLabel: string,
  deadlineDate: string,
  daysLeft: number
) {
  const urgency = daysLeft === 0 ? '🚨 TODAY' : daysLeft === 1 ? '⚠️ TOMORROW' : `⏰ ${daysLeft} days left`
  const caseUrl = `${APP_URL}/cases/${caseItem.id}`

  const message = {
    blocks: [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: `${urgency} — Chargeback Deadline`,
        },
      },
      {
        type: 'section',
        fields: [
          { type: 'mrkdwn', text: `*Case ID:*\n${caseItem.id.slice(0, 8)}...` },
          { type: 'mrkdwn', text: `*Merchant:*\n${caseItem.merchant_name}` },
          { type: 'mrkdwn', text: `*Deadline Type:*\n${deadlineLabel}` },
          { type: 'mrkdwn', text: `*Due Date:*\n${formatDate(deadlineDate)}` },
          { type: 'mrkdwn', text: `*Transaction ID:*\n${caseItem.transaction_id}` },
          { type: 'mrkdwn', text: `*Amount:*\nIDR ${caseItem.chargeback_amount?.toLocaleString('id-ID') ?? caseItem.amount.toLocaleString('id-ID')}` },
        ],
      },
      {
        type: 'actions',
        elements: [
          {
            type: 'button',
            text: { type: 'plain_text', text: 'View Case' },
            url: caseUrl,
            style: 'primary',
          },
        ],
      },
    ],
  }

  await fetch(WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(message),
  })
}

export async function checkAndSendDeadlineAlerts(cases: ChargebackCase[]) {
  const ALERT_DAYS = [0, 1, 3]

  for (const caseItem of cases) {
    if (caseItem.status === 'closed_won' || caseItem.status === 'chargedback_lost') continue

    for (const { label, date } of getDeadlines(caseItem)) {
      if (!date) continue
      const days = daysUntil(date)
      if (days !== null && ALERT_DAYS.includes(days)) {
        await sendDeadlineAlert(caseItem, label, date, days)
      }
    }
  }
}
