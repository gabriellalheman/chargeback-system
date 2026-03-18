import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, differenceInDays, parseISO } from 'date-fns'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount)
}

export function formatDate(date: string | null): string {
  if (!date) return '-'
  return format(parseISO(date), 'dd MMM yyyy')
}

export function formatDateTime(date: string | null): string {
  if (!date) return '-'
  return format(parseISO(date), 'dd MMM yyyy HH:mm')
}

export function daysUntil(date: string | null): number | null {
  if (!date) return null
  return differenceInDays(parseISO(date), new Date())
}

export function getDeadlineColor(days: number | null): string {
  if (days === null) return ''
  if (days < 0) return 'text-red-600 font-semibold'
  if (days <= 1) return 'text-red-500 font-semibold'
  if (days <= 3) return 'text-yellow-600 font-semibold'
  return 'text-gray-600'
}

export function generateInvoiceNumber(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0')
  return `INV-CB-${year}${month}-${random}`
}
