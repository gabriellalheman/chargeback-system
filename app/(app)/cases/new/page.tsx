import CaseForm from '@/components/cases/CaseForm'

export default function NewCasePage() {
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">New Chargeback Case</h1>
        <p className="text-slate-500 text-sm mt-1">Fill in the transaction and chargeback details</p>
      </div>
      <CaseForm />
    </div>
  )
}
