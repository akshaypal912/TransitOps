import { useState } from 'react'
import { AlertTriangle, Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { api, apiData, ApiError } from '@/lib/api'
import { useFetch } from '@/hooks/useFetch'
import { useAuth } from '@/context/AuthContext'
import { can } from '@/lib/permissions'
import { daysUntil, formatDate, titleCase } from '@/lib/format'
import type { Driver, DriverStatus } from '@/types'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogFooter,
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
import { cn } from '@/lib/utils'

const STATUSES: DriverStatus[] = ['AVAILABLE', 'ON_TRIP', 'OFF_DUTY', 'SUSPENDED']
const ALL = '__all__'

interface FormState {
  name: string
  licenseNumber: string
  licenseCategory: string
  licenseExpiry: string
  contactNumber: string
  safetyScore: string
  status: DriverStatus
  region: string
}

const emptyForm: FormState = {
  name: '',
  licenseNumber: '',
  licenseCategory: '',
  licenseExpiry: '',
  contactNumber: '',
  safetyScore: '100',
  status: 'AVAILABLE',
  region: '',
}

function LicenseCell({ expiry }: { expiry: string }) {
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

export default function DriversPage() {
  const { user } = useAuth()
  const canWrite = can(user?.role, 'driverManagers')

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState(ALL)
  const [sortBy, setSortBy] = useState('createdAt')

  const { data, loading, refetch } = useFetch<Driver[]>(
    () =>
      apiData<Driver[]>('/drivers', {
        params: {
          search: search || undefined,
          status: status === ALL ? undefined : status,
          sortBy,
          order: sortBy === 'name' ? 'asc' : sortBy === 'licenseExpiry' ? 'asc' : 'desc',
        },
      }),
    [search, status, sortBy],
  )

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Driver | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Driver | null>(null)

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setDialogOpen(true)
  }

  function openEdit(d: Driver) {
    setEditing(d)
    setForm({
      name: d.name,
      licenseNumber: d.licenseNumber,
      licenseCategory: d.licenseCategory,
      licenseExpiry: d.licenseExpiry.slice(0, 10),
      contactNumber: d.contactNumber,
      safetyScore: String(d.safetyScore),
      status: d.status,
      region: d.region ?? '',
    })
    setDialogOpen(true)
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const payload = {
      name: form.name,
      licenseNumber: form.licenseNumber,
      licenseCategory: form.licenseCategory,
      licenseExpiry: new Date(form.licenseExpiry).toISOString(),
      contactNumber: form.contactNumber,
      safetyScore: Number(form.safetyScore),
      status: form.status,
      region: form.region || null,
    }
    try {
      if (editing) {
        await api(`/drivers/${editing.id}`, { method: 'PUT', body: payload })
        toast.success('Driver updated')
      } else {
        await api('/drivers', { method: 'POST', body: payload })
        toast.success('Driver created')
      }
      setDialogOpen(false)
      refetch()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to save driver')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Driver Management"
        description="Driver profiles, license validity, and safety scores."
        actions={
          canWrite && (
            <Button onClick={openCreate}>
              <Plus className="mr-1 size-4" /> Add Driver
            </Button>
          )
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            placeholder="Search name or license..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All statuses</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {titleCase(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="createdAt">Newest</SelectItem>
            <SelectItem value="name">Name</SelectItem>
            <SelectItem value="licenseExpiry">License expiry</SelectItem>
            <SelectItem value="safetyScore">Safety score</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>License No.</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>License Expiry</TableHead>
              <TableHead className="text-right">Safety</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Status</TableHead>
              {canWrite && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading &&
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={canWrite ? 8 : 7}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!loading && data?.length === 0 && (
              <TableRow>
                <TableCell colSpan={canWrite ? 8 : 7} className="text-center text-muted-foreground">
                  No drivers found.
                </TableCell>
              </TableRow>
            )}
            {!loading &&
              data?.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-medium">{d.name}</TableCell>
                  <TableCell>{d.licenseNumber}</TableCell>
                  <TableCell>{d.licenseCategory}</TableCell>
                  <TableCell>
                    <LicenseCell expiry={d.licenseExpiry} />
                  </TableCell>
                  <TableCell className="text-right">{d.safetyScore}</TableCell>
                  <TableCell>{d.contactNumber}</TableCell>
                  <TableCell>
                    <StatusBadge status={d.status} />
                  </TableCell>
                  {canWrite && (
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(d)}>
                        <Pencil className="size-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(d)}>
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Driver' : 'Add Driver'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="grid grid-cols-2 gap-4">
            <div className="space-y-2 col-span-2">
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="space-y-2">
              <Label>License Number</Label>
              <Input
                value={form.licenseNumber}
                onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>License Category</Label>
              <Input
                value={form.licenseCategory}
                onChange={(e) => setForm({ ...form, licenseCategory: e.target.value })}
                placeholder="e.g. C, CE, D"
                required
              />
            </div>
            <div className="space-y-2">
              <Label>License Expiry</Label>
              <Input
                type="date"
                value={form.licenseExpiry}
                onChange={(e) => setForm({ ...form, licenseExpiry: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Contact Number</Label>
              <Input
                value={form.contactNumber}
                onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Safety Score (0-100)</Label>
              <Input
                type="number"
                min="0"
                max="100"
                value={form.safetyScore}
                onChange={(e) => setForm({ ...form, safetyScore: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as DriverStatus })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {titleCase(s)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 col-span-2">
              <Label>Region</Label>
              <Input
                value={form.region}
                onChange={(e) => setForm({ ...form, region: e.target.value })}
                placeholder="Optional"
              />
            </div>
            <DialogFooter className="col-span-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                {editing ? 'Save changes' : 'Create driver'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete driver?"
        description={`This will permanently remove ${deleteTarget?.name}. This cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => api(`/drivers/${deleteTarget!.id}`, { method: 'DELETE' })}
        onDone={() => {
          toast.success('Driver deleted')
          setDeleteTarget(null)
          refetch()
        }}
      />
    </div>
  )
}
