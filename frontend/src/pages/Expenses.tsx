import { useState } from 'react'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { api, apiData, ApiError } from '@/lib/api'
import { useFetch } from '@/hooks/useFetch'
import { useAuth } from '@/context/AuthContext'
import { can } from '@/lib/permissions'
import { formatCurrency, formatDate, titleCase } from '@/lib/format'
import type { Expense, ExpenseType, Vehicle } from '@/types'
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

const TYPES: ExpenseType[] = ['TOLL', 'PARKING', 'FINE', 'MAINTENANCE', 'OTHER']
const ALL = '__all__'

export default function ExpensesPage() {
  const { user } = useAuth()
  const canWrite = can(user?.role, 'financeManagers')

  const [typeFilter, setTypeFilter] = useState(ALL)
  const { data, loading, refetch } = useFetch<Expense[]>(
    () => apiData<Expense[]>('/expenses', { params: { type: typeFilter === ALL ? undefined : typeFilter } }),
    [typeFilter],
  )

  const [createOpen, setCreateOpen] = useState(false)
  const { data: vehicles } = useFetch<Vehicle[]>(() => apiData<Vehicle[]>('/vehicles'), [createOpen])

  const [form, setForm] = useState({ type: 'TOLL' as ExpenseType, amount: '', description: '', vehicleId: '', date: '' })
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null)

  function openCreate() {
    setForm({ type: 'TOLL', amount: '', description: '', vehicleId: '', date: new Date().toISOString().slice(0, 10) })
    setCreateOpen(true)
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await api('/expenses', {
        method: 'POST',
        body: {
          type: form.type,
          amount: Number(form.amount),
          description: form.description || null,
          vehicleId: form.vehicleId || null,
          date: form.date ? new Date(form.date).toISOString() : undefined,
        },
      })
      toast.success('Expense added')
      setCreateOpen(false)
      refetch()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to add expense')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Expenses"
        description="Tolls, fines, parking, and other operational expenses."
        actions={
          canWrite && (
            <Button onClick={openCreate}>
              <Plus className="mr-1 size-4" /> Add Expense
            </Button>
          )
        }
      />

      <div className="mb-4 flex items-center gap-2">
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All types</SelectItem>
            {TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {titleCase(t)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Type</TableHead>
              <TableHead>Vehicle</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Amount</TableHead>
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
                  No expenses recorded.
                </TableCell>
              </TableRow>
            )}
            {!loading &&
              data?.map((ex) => (
                <TableRow key={ex.id}>
                  <TableCell className="font-medium">{titleCase(ex.type)}</TableCell>
                  <TableCell>{ex.vehicle?.registrationNumber ?? '—'}</TableCell>
                  <TableCell className="max-w-xs truncate text-muted-foreground">
                    {ex.description ?? '—'}
                  </TableCell>
                  <TableCell>{formatDate(ex.date)}</TableCell>
                  <TableCell className="text-right">{formatCurrency(ex.amount)}</TableCell>
                  {canWrite && (
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(ex)}>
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
            <DialogTitle>Add Expense</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Type</Label>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as ExpenseType })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {titleCase(t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Amount</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2 col-span-2">
              <Label>Vehicle (optional)</Label>
              <Select
                value={form.vehicleId || ALL}
                onValueChange={(v) => setForm({ ...form, vehicleId: v === ALL ? '' : v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>None</SelectItem>
                  {vehicles?.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.registrationNumber} · {v.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 col-span-2">
              <Label>Description</Label>
              <Input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="space-y-2 col-span-2">
              <Label>Date</Label>
              <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <DialogFooter className="col-span-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                Add Expense
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete expense?"
        confirmLabel="Delete"
        destructive
        onConfirm={() => api(`/expenses/${deleteTarget!.id}`, { method: 'DELETE' })}
        onDone={() => {
          toast.success('Expense deleted')
          setDeleteTarget(null)
          refetch()
        }}
      />
    </div>
  )
}
