import { useState } from 'react'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { api, apiData, ApiError } from '@/lib/api'
import { useFetch } from '@/hooks/useFetch'
import { useAuth } from '@/context/AuthContext'
import { can } from '@/lib/permissions'
import { formatCurrency, formatDate, formatNumber } from '@/lib/format'
import type { FuelLog, Vehicle } from '@/types'
import { PageHeader } from '@/components/PageHeader'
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

export default function FuelPage() {
  const { user } = useAuth()
  const canWrite = can(user?.role, 'financeManagers')

  const { data, loading, refetch } = useFetch<FuelLog[]>(() => apiData<FuelLog[]>('/fuel-logs'), [])

  const [createOpen, setCreateOpen] = useState(false)
  const { data: vehicles } = useFetch<Vehicle[]>(() => apiData<Vehicle[]>('/vehicles'), [createOpen])

  const [form, setForm] = useState({ vehicleId: '', liters: '', cost: '', odometer: '', date: '' })
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<FuelLog | null>(null)

  function openCreate() {
    setForm({ vehicleId: '', liters: '', cost: '', odometer: '', date: new Date().toISOString().slice(0, 10) })
    setCreateOpen(true)
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await api('/fuel-logs', {
        method: 'POST',
        body: {
          vehicleId: form.vehicleId,
          liters: Number(form.liters),
          cost: Number(form.cost),
          odometer: form.odometer ? Number(form.odometer) : undefined,
          date: form.date ? new Date(form.date).toISOString() : undefined,
        },
      })
      toast.success('Fuel log added')
      setCreateOpen(false)
      refetch()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to add fuel log')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Fuel Logs"
        description="Track fuel consumption and cost per vehicle."
        actions={
          canWrite && (
            <Button onClick={openCreate}>
              <Plus className="mr-1 size-4" /> Add Fuel Log
            </Button>
          )
        }
      />

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Vehicle</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Liters</TableHead>
              <TableHead className="text-right">Cost</TableHead>
              <TableHead className="text-right">Odometer</TableHead>
              {canWrite && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading &&
              Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={canWrite ? 6 : 5}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!loading && data?.length === 0 && (
              <TableRow>
                <TableCell colSpan={canWrite ? 6 : 5} className="text-center text-muted-foreground">
                  No fuel logs yet.
                </TableCell>
              </TableRow>
            )}
            {!loading &&
              data?.map((f) => (
                <TableRow key={f.id}>
                  <TableCell className="font-medium">{f.vehicle?.registrationNumber ?? '—'}</TableCell>
                  <TableCell>{formatDate(f.date)}</TableCell>
                  <TableCell className="text-right">{formatNumber(f.liters, 1)}</TableCell>
                  <TableCell className="text-right">{formatCurrency(f.cost)}</TableCell>
                  <TableCell className="text-right">{f.odometer ? formatNumber(f.odometer) : '—'}</TableCell>
                  {canWrite && (
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(f)}>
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
            <DialogTitle>Add Fuel Log</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="grid grid-cols-2 gap-4">
            <div className="space-y-2 col-span-2">
              <Label>Vehicle</Label>
              <Select value={form.vehicleId} onValueChange={(v) => setForm({ ...form, vehicleId: v })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select vehicle" />
                </SelectTrigger>
                <SelectContent>
                  {vehicles?.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.registrationNumber} · {v.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Liters</Label>
              <Input
                type="number"
                min="0"
                step="0.1"
                value={form.liters}
                onChange={(e) => setForm({ ...form, liters: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Cost</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form.cost}
                onChange={(e) => setForm({ ...form, cost: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Odometer (km)</Label>
              <Input
                type="number"
                min="0"
                value={form.odometer}
                onChange={(e) => setForm({ ...form, odometer: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Date</Label>
              <Input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </div>
            <DialogFooter className="col-span-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving || !form.vehicleId}>
                {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                Add Log
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete fuel log?"
        confirmLabel="Delete"
        destructive
        onConfirm={() => api(`/fuel-logs/${deleteTarget!.id}`, { method: 'DELETE' })}
        onDone={() => {
          toast.success('Fuel log deleted')
          setDeleteTarget(null)
          refetch()
        }}
      />
    </div>
  )
}
