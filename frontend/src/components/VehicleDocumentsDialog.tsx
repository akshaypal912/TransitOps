import { useState } from 'react'
import { AlertTriangle, Download, FileText, Loader2, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { apiData, ApiError, getToken } from '@/lib/api'
import { useFetch } from '@/hooks/useFetch'
import { daysUntil, formatBytes, formatDate, titleCase } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { DocumentType, Vehicle, VehicleDocument } from '@/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'

const DOCUMENT_TYPES: DocumentType[] = [
  'REGISTRATION',
  'INSURANCE',
  'PERMIT',
  'POLLUTION',
  'FITNESS',
  'OTHER',
]

interface UploadState {
  type: DocumentType
  documentNumber: string
  issueDate: string
  expiryDate: string
  file: File | null
}

const emptyUpload: UploadState = {
  type: 'REGISTRATION',
  documentNumber: '',
  issueDate: '',
  expiryDate: '',
  file: null,
}

function ExpiryCell({ expiry }: { expiry: string | null }) {
  if (!expiry) return <span className="text-muted-foreground">—</span>
  const days = daysUntil(expiry)
  const expired = days < 0
  const soon = days >= 0 && days <= 30
  return (
    <div className="flex items-center gap-1.5">
      <span className={cn(expired && 'text-destructive', soon && 'text-amber-600 dark:text-amber-400')}>
        {formatDate(expiry)}
      </span>
      {(expired || soon) && (
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium',
            expired
              ? 'bg-red-500/15 text-red-600 dark:text-red-400'
              : 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
          )}
        >
          <AlertTriangle className="size-3" />
          {expired ? 'Expired' : `${days}d`}
        </span>
      )}
    </div>
  )
}

export function VehicleDocumentsDialog({
  vehicle,
  canWrite,
  onOpenChange,
}: {
  vehicle: Vehicle
  canWrite: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { data, loading, refetch } = useFetch<VehicleDocument[]>(
    () => apiData<VehicleDocument[]>('/documents', { params: { vehicleId: vehicle.id } }),
    [vehicle.id],
  )

  const [upload, setUpload] = useState<UploadState>(emptyUpload)
  const [uploading, setUploading] = useState(false)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault()
    if (!upload.file) {
      toast.error('Please choose a file')
      return
    }
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', upload.file)
      fd.append('vehicleId', vehicle.id)
      fd.append('type', upload.type)
      if (upload.documentNumber) fd.append('documentNumber', upload.documentNumber)
      if (upload.issueDate) fd.append('issueDate', new Date(upload.issueDate).toISOString())
      if (upload.expiryDate) fd.append('expiryDate', new Date(upload.expiryDate).toISOString())

      const res = await fetch('/api/documents', {
        method: 'POST',
        headers: { Authorization: `Bearer ${getToken()}` },
        body: fd,
      })
      if (!res.ok) {
        const json = await res.json().catch(() => ({}))
        throw new ApiError(res.status, json.error ?? 'Upload failed')
      }
      toast.success('Document uploaded')
      setUpload(emptyUpload)
      // Reset the native file input by clearing its value via key remount below.
      refetch()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  async function handleDownload(doc: VehicleDocument) {
    setDownloadingId(doc.id)
    try {
      const res = await fetch(`/api/documents/${doc.id}/download`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      })
      if (!res.ok) throw new Error('Download failed')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = doc.fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch {
      toast.error('Failed to download document')
    } finally {
      setDownloadingId(null)
    }
  }

  async function handleDelete(doc: VehicleDocument) {
    setDeletingId(doc.id)
    try {
      const res = await fetch(`/api/documents/${doc.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${getToken()}` },
      })
      if (!res.ok) throw new Error('Delete failed')
      toast.success('Document deleted')
      refetch()
    } catch {
      toast.error('Failed to delete document')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Documents — {vehicle.registrationNumber}</DialogTitle>
          <DialogDescription>
            Registration, insurance, permits and other files for {vehicle.name}.
          </DialogDescription>
        </DialogHeader>

        {canWrite && (
          <form
            onSubmit={handleUpload}
            className="grid grid-cols-1 gap-3 rounded-lg border bg-muted/30 p-4 sm:grid-cols-2"
          >
            <div className="space-y-1.5">
              <Label>Document type</Label>
              <Select
                value={upload.type}
                onValueChange={(v) => setUpload({ ...upload, type: v as DocumentType })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOCUMENT_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {titleCase(t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Document number</Label>
              <Input
                value={upload.documentNumber}
                onChange={(e) => setUpload({ ...upload, documentNumber: e.target.value })}
                placeholder="Optional"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Issue date</Label>
              <Input
                type="date"
                value={upload.issueDate}
                onChange={(e) => setUpload({ ...upload, issueDate: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Expiry date</Label>
              <Input
                type="date"
                value={upload.expiryDate}
                onChange={(e) => setUpload({ ...upload, expiryDate: e.target.value })}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>File (PDF, PNG, JPG, WEBP — max 10MB)</Label>
              <Input
                key={upload.file ? 'has-file' : 'no-file'}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*"
                onChange={(e) => setUpload({ ...upload, file: e.target.files?.[0] ?? null })}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={uploading} className="w-full sm:w-auto">
                {uploading ? (
                  <Loader2 className="mr-1 size-4 animate-spin" />
                ) : (
                  <Upload className="mr-1 size-4" />
                )}
                Upload document
              </Button>
            </div>
          </form>
        )}

        <div className="max-h-[45vh] overflow-y-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Type</TableHead>
                <TableHead>File</TableHead>
                <TableHead>Number</TableHead>
                <TableHead>Expiry</TableHead>
                <TableHead className="text-right">Size</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading &&
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={6}>
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))}
              {!loading && data?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    No documents uploaded yet.
                  </TableCell>
                </TableRow>
              )}
              {!loading &&
                data?.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell>
                      <Badge variant="secondary">{titleCase(doc.type)}</Badge>
                    </TableCell>
                    <TableCell className="max-w-[180px]">
                      <span className="flex items-center gap-1.5 truncate" title={doc.fileName}>
                        <FileText className="size-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">{doc.fileName}</span>
                      </span>
                    </TableCell>
                    <TableCell>{doc.documentNumber ?? '—'}</TableCell>
                    <TableCell>
                      <ExpiryCell expiry={doc.expiryDate} />
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {formatBytes(doc.fileSize)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={downloadingId === doc.id}
                        onClick={() => handleDownload(doc)}
                        title="Download"
                      >
                        {downloadingId === doc.id ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Download className="size-4" />
                        )}
                      </Button>
                      {canWrite && (
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={deletingId === doc.id}
                          onClick={() => handleDelete(doc)}
                          title="Delete"
                        >
                          {deletingId === doc.id ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <Trash2 className="size-4 text-destructive" />
                          )}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>
      </DialogContent>
    </Dialog>
  )
}
