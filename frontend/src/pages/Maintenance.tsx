import { useState } from 'react'
import { CheckCircle2, Loader2, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { api, apiData, ApiError } from '@/lib/api'
import { useFetch } from '@/hooks/useFetch'
import { useAuth } from '@/context/AuthContext'
import { can } from '@/lib/permissions'
import { formatCurrency, formatDate, titleCase } from '@/lib/format'
import type { MaintenanceLog, MaintenanceStatus, Vehicle } from '@/types'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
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

const STATUSES: MaintenanceStatus[] = ['OPEN', 'CLOSED']
const ALL = '__all__'

export default function MaintenancePage() {
  const { user } = useAuth()
  const canWrite = can(user?.role, 'maintenanceManagers')

  const [status, setStatus] = useState(ALL)
  const { data, loading, refetch } = useFetch<MaintenanceLog[]>(
    () => apiData<MaintenanceLog[]>('/maintenance', { params: { status: status === ALL ? undefined : status } }),
    [status],
  )

  const [createOpen, setCreateOpen] = useState(false)
  const { data: vehicles } = useFetch<Vehicle[]>(() => apiData<Vehicle[]>('/vehicles'), [createOpen])
  const eligibleVehicles = (vehicles ?? []).filter(
    (v) => v.status !== 'RETIRED' && v.status !== 'ON_TRIP',
  )

  const [form, setForm] = useState({ vehicleId: '', title: '', description: '', cost: '0' })
  const [saving, setSaving] = useState(false)
  const [closeTarget, setCloseTarget] = useState<MaintenanceLog | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<MaintenanceLog | null>(null)

  function openCreate() {
    setForm({ vehicleId: '', title: '', description: '', cost: '0' })
    setCreateOpen(true)
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await api('/maintenance', {
        method: 'POST',
        body: {
          vehicleId: form.vehicleId,
          title: form.title,
          description: form.description || null,
          cost: Number(form.cost) || 0,
        },
      })
      toast.success('Maintenance opened — vehicle moved to In Shop')
      setCreateOpen(false)
      refetch()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to open maintenance')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Maintenance"
        description="Vehicle maintenance logs. Opening a record moves the vehicle to In Shop."
        actions={
          canWrite && (
            <Button onClick={openCreate}>
              <Plus className="mr-1 size-4" /> New Maintenance
            </Button>
          )
        }
      />

      <div className="mb-4 flex items-center gap-2">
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
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Vehicle</TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="text-right">Cost</TableHead>
              <TableHead>Opened</TableHead>
              <TableHead>Status</TableHead>
              {canWrite && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading &&
              Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={canWrite ? 7 : 6}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!loading && data?.length === 0 && (
              <TableRow>
                <TableCell colSpan={canWrite ? 7 : 6} className="text-center text-muted-foreground">
                  No maintenance records.
                </TableCell>
              </TableRow>
            )}
            {!loading &&
              data?.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="font-medium">{m.vehicle?.registrationNumber ?? '—'}</TableCell>
                  <TableCell>{m.title}</TableCell>
                  <TableCell className="max-w-xs truncate text-muted-foreground">
                    {m.description ?? '—'}
                  </TableCell>
                  <TableCell className="text-right">{formatCurrency(m.cost)}</TableCell>
                  <TableCell>{formatDate(m.openedAt)}</TableCell>
                  <TableCell>
                    <StatusBadge status={m.status} />
                  </TableCell>
                  {canWrite && (
                    <TableCell className="text-right">
                      {m.status === 'OPEN' && (
                        <Button variant="ghost" size="icon" onClick={() => setCloseTarget(m)} title="Close">
                          <CheckCircle2 className="size-4 text-emerald-600" />
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(m)}>
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Maintenance Record</DialogTitle>
            <DialogDescription>The selected vehicle will be moved to In Shop.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-2">
              <Label>Vehicle</Label>
              <Select value={form.vehicleId} onValueChange={(v) => setForm({ ...form, vehicleId: v })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select vehicle" />
                </SelectTrigger>
                <SelectContent>
                  {eligibleVehicles.length === 0 && (
                    <div className="px-2 py-1.5 text-sm text-muted-foreground">No eligible vehicles</div>
                  )}
                  {eligibleVehicles.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.registrationNumber} · {v.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Title</Label>
              <Input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Oil Change"
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Cost</Label>
              <Input
                type="number"
                min="0"
                value={form.cost}
                onChange={(e) => setForm({ ...form, cost: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving || !form.vehicleId}>
                {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                Open Maintenance
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!closeTarget}
        onOpenChange={(o) => !o && setCloseTarget(null)}
        title="Close maintenance?"
        description="The vehicle will be restored to Available (unless retired or under other open jobs)."
        confirmLabel="Close record"
        onConfirm={() => api(`/maintenance/${closeTarget!.id}/close`, { method: 'POST' })}
        onDone={() => {
          toast.success('Maintenance closed')
          setCloseTarget(null)
          refetch()
        }}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete maintenance record?"
        description="This permanently removes the record."
        confirmLabel="Delete"
        destructive
        onConfirm={() => api(`/maintenance/${deleteTarget!.id}`, { method: 'DELETE' })}
        onDone={() => {
          toast.success('Record deleted')
          setDeleteTarget(null)
          refetch()
        }}
      />
    </div>
  )
}
