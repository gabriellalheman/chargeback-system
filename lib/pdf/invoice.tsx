'use client'

import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
} from '@react-pdf/renderer'
import { ChargebackCase } from '@/types'
import { formatDate } from '@/lib/utils'

// ─── Styles ──────────────────────────────────────────────────────────────────
// To customise with a template later, edit the styles below and add a logo
// by importing an Image from @react-pdf/renderer and placing it in the header.

const styles = StyleSheet.create({
  page: {
    fontFamily: 'Helvetica',
    fontSize: 10,
    paddingTop: 48,
    paddingBottom: 48,
    paddingHorizontal: 48,
    color: '#1a1a1a',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 32,
  },
  company: {
    fontSize: 18,
    fontFamily: 'Helvetica-Bold',
    color: '#0f172a',
  },
  companySubtitle: {
    fontSize: 9,
    color: '#64748b',
    marginTop: 2,
  },
  invoiceTitle: {
    fontSize: 24,
    fontFamily: 'Helvetica-Bold',
    color: '#0f172a',
    textAlign: 'right',
  },
  invoiceMeta: {
    fontSize: 9,
    color: '#64748b',
    textAlign: 'right',
    marginTop: 4,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    marginBottom: 20,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 9,
    fontFamily: 'Helvetica-Bold',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  label: {
    width: 160,
    color: '#64748b',
  },
  value: {
    flex: 1,
    color: '#0f172a',
    fontFamily: 'Helvetica-Bold',
  },
  table: {
    marginBottom: 20,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    padding: 8,
    borderRadius: 4,
  },
  tableHeaderCell: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 9,
    color: '#475569',
  },
  tableRow: {
    flexDirection: 'row',
    padding: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  col1: { flex: 3 },
  col2: { flex: 1, textAlign: 'right' },
  totalRow: {
    flexDirection: 'row',
    padding: 8,
    backgroundColor: '#0f172a',
    borderRadius: 4,
    marginTop: 4,
  },
  totalLabel: {
    flex: 3,
    color: '#ffffff',
    fontFamily: 'Helvetica-Bold',
  },
  totalValue: {
    flex: 1,
    color: '#ffffff',
    fontFamily: 'Helvetica-Bold',
    textAlign: 'right',
  },
  footer: {
    position: 'absolute',
    bottom: 32,
    left: 48,
    right: 48,
    textAlign: 'center',
    color: '#94a3b8',
    fontSize: 8,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingTop: 8,
  },
})

interface InvoiceProps {
  caseData: ChargebackCase
  invoiceNumber: string
}

function formatIDR(amount: number): string {
  return `IDR ${amount.toLocaleString('id-ID')}`
}

// ─── Invoice Document ─────────────────────────────────────────────────────────
// This is the PDF template. To customise it in the future:
// 1. Add a logo: import { Image } from '@react-pdf/renderer' and place <Image src="..." style={...} /> in the header
// 2. Change company name/address in the header section below
// 3. Modify styles above to match your brand colors

export function InvoiceDocument({ caseData, invoiceNumber }: InvoiceProps) {
  const amount = caseData.chargeback_amount ?? caseData.amount

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            {/* TEMPLATE: Replace "Pivot" with your company name, add logo here */}
            <Text style={styles.company}>Pivot</Text>
            <Text style={styles.companySubtitle}>Payment Gateway</Text>
          </View>
          <View>
            <Text style={styles.invoiceTitle}>INVOICE</Text>
            <Text style={styles.invoiceMeta}>{invoiceNumber}</Text>
            <Text style={styles.invoiceMeta}>Date: {formatDate(new Date().toISOString())}</Text>
          </View>
        </View>

        <View style={styles.divider} />

        {/* Billing info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Bill To</Text>
          <View style={styles.row}>
            <Text style={styles.label}>Merchant</Text>
            <Text style={styles.value}>{caseData.merchant_name}</Text>
          </View>
          {caseData.merchant_id && (
            <View style={styles.row}>
              <Text style={styles.label}>Merchant ID</Text>
              <Text style={styles.value}>{caseData.merchant_id}</Text>
            </View>
          )}
        </View>

        {/* Chargeback details */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Chargeback Details</Text>
          <View style={styles.row}>
            <Text style={styles.label}>Transaction ID</Text>
            <Text style={styles.value}>{caseData.transaction_id}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Transaction Date</Text>
            <Text style={styles.value}>{formatDate(caseData.transaction_date)}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Chargeback Date</Text>
            <Text style={styles.value}>{formatDate(caseData.chargeback_date)}</Text>
          </View>
          {caseData.chargeback_code && (
            <View style={styles.row}>
              <Text style={styles.label}>Chargeback Code</Text>
              <Text style={styles.value}>{caseData.chargeback_code}</Text>
            </View>
          )}
          {caseData.chargeback_reason && (
            <View style={styles.row}>
              <Text style={styles.label}>Reason</Text>
              <Text style={styles.value}>{caseData.chargeback_reason}</Text>
            </View>
          )}
          {caseData.acquiring_bank && (
            <View style={styles.row}>
              <Text style={styles.label}>Acquiring Bank</Text>
              <Text style={styles.value}>{caseData.acquiring_bank}</Text>
            </View>
          )}
          {caseData.rrn && (
            <View style={styles.row}>
              <Text style={styles.label}>RRN</Text>
              <Text style={styles.value}>{caseData.rrn}</Text>
            </View>
          )}
        </View>

        {/* Amount table */}
        <View style={styles.table}>
          <Text style={styles.sectionTitle}>Amount</Text>
          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderCell, styles.col1]}>Description</Text>
            <Text style={[styles.tableHeaderCell, styles.col2]}>Amount</Text>
          </View>
          <View style={styles.tableRow}>
            <Text style={styles.col1}>
              Chargeback deduction — {caseData.transaction_id}
            </Text>
            <Text style={styles.col2}>{formatIDR(amount)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total Due</Text>
            <Text style={styles.totalValue}>{formatIDR(amount)}</Text>
          </View>
        </View>

        {/* Notes */}
        {caseData.notes && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Notes</Text>
            <Text style={{ color: '#475569' }}>{caseData.notes}</Text>
          </View>
        )}

        {/* Footer */}
        <Text style={styles.footer}>
          This invoice was auto-generated by the Pivot Chargeback Management System. Case ID: {caseData.id}
        </Text>
      </Page>
    </Document>
  )
}
