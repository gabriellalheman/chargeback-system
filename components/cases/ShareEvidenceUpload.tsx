'use client'

import { useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { Upload, CheckCircle } from 'lucide-react'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export default function ShareEvidenceUpload({ caseId }: { caseId: string }) {
  const [uploading, setUploading] = useState(false)
  const [name, setName] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [uploaded, setUploaded] = useState(false)

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault()
    if (!file || !name) return
    setUploading(true)

    const path = `${caseId}/merchant-${Date.now()}-${file.name}`
    const { error: uploadError } = await supabase.storage.from('evidence').upload(path, file)

    if (uploadError) {
      toast.error('Upload failed: ' + uploadError.message)
      setUploading(false)
      return
    }

    const { data: { publicUrl } } = supabase.storage.from('evidence').getPublicUrl(path)

    const { error: dbError } = await supabase.from('case_evidence').insert({
      case_id: caseId,
      file_name: file.name,
      file_url: publicUrl,
      file_size: file.size,
      uploaded_by: 'merchant',
      uploader_name: name,
    })

    if (dbError) {
      toast.error('Failed to save: ' + dbError.message)
    } else {
      setUploaded(true)
      toast.success('Evidence uploaded successfully')
    }
    setUploading(false)
  }

  if (uploaded) {
    return (
      <div className="bg-white rounded-xl border border-green-200 p-6 text-center space-y-2">
        <CheckCircle className="w-8 h-8 text-green-500 mx-auto" />
        <p className="font-semibold text-slate-900">Evidence submitted successfully</p>
        <p className="text-sm text-slate-500">The Pivot team will review your submission.</p>
        <button onClick={() => setUploaded(false)} className="text-xs text-blue-600 hover:underline">Upload another file</button>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6">
      <h2 className="font-semibold text-slate-900 mb-4">Upload Evidence</h2>
      <form onSubmit={handleUpload} className="space-y-4">
        <div className="space-y-2">
          <Label>Your Name / Company</Label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. John Doe – PT Example Indonesia"
            required
          />
        </div>
        <div className="space-y-2">
          <Label>Evidence File</Label>
          <Input
            type="file"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            required
            accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx,.zip"
          />
          <p className="text-xs text-slate-400">Accepted: PDF, images, Word, Excel, ZIP. Max 50MB.</p>
        </div>
        <Button type="submit" disabled={uploading || !file || !name} className="w-full">
          <Upload className="w-4 h-4 mr-2" />
          {uploading ? 'Uploading...' : 'Submit Evidence'}
        </Button>
      </form>
    </div>
  )
}
