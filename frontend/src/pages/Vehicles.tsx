import { useState } from 'react'
import { FileText, Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { api, apiData, ApiError } from '@/lib/api'
import { useFetch } from '@/hooks/useFetch'
import { useAuth } from '@/context/AuthContext'
import { can } from '@/lib/permissions'
import { formatNumber, titleCase } from '@/lib/format'
import type { Vehicle, VehicleStatus, VehicleType } from '@/types'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { VehicleDocumentsDialog } from '@/components/VehicleDocumentsDialog'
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

const TYPES: VehicleType[] = ['TRUCK', 'VAN', 'CAR', 'BUS', 'TRAILER', 'BIKE']
const STATUSES: VehicleStatus[] = ['AVAILABLE', 'ON_TRIP', 'IN_SHOP', 'RETIRED']
const ALL = '__all__'

interface FormState {
  registrationNumber: string
  name: string
  type: VehicleType
  maxLoadCapacity: string
  odometer: string
  acquisitionCost: string
  status: VehicleStatus
  region: string
}

const emptyForm: FormState = {
  registrationNumber: '',
  name: '',
  type: 'VAN',
  maxLoadCapacity: '',
  odometer: '0',
  acquisitionCost: '0',
  status: 'AVAILABLE',
  region: '',
}

export default function VehiclesPage() {
  const { user } = useAuth()
  const canWrite = can(user?.role, 'vehicleManagers')

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState(ALL)
  const [type, setType] = useState(ALL)
  const [sortBy, setSortBy] = useState('createdAt')

  const { data, loading, refetch } = useFetch<Vehicle[]>(
    () =>
      apiData<Vehicle[]>('/vehicles', {
        params: {
          search: search || undefined,
          status: status === ALL ? undefined : status,
          type: type === ALL ? undefined : type,
          sortBy,
          order: sortBy === 'name' || sortBy === 'registrationNumber' ? 'asc' : 'desc',
        },
      }),
    [search, status, type, sortBy],
  )

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Vehicle | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Vehicle | null>(null)
  const [docVehicle, setDocVehicle] = useState<Vehicle | null>(null)

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setDialogOpen(true)
  }

  function openEdit(v: Vehicle) {
    setEditing(v)
    setForm({
      registrationNumber: v.registrationNumber,
      name: v.name,
      type: v.type,
      maxLoadCapacity: String(v.maxLoadCapacity),
      odometer: String(v.odometer),
      acquisitionCost: String(v.acquisitionCost),
      status: v.status,
      region: v.region ?? '',
    })
    setDialogOpen(true)
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const payload = {
      registrationNumber: form.registrationNumber,
      name: form.name,
      type: form.type,
      maxLoadCapacity: Number(form.maxLoadCapacity),
      odometer: Number(form.odometer),
      acquisitionCost: Number(form.acquisitionCost),
      status: form.status,
      region: form.region || null,
    }
    try {
      if (editing) {
        await api(`/vehicles/${editing.id}`, { method: 'PUT', body: payload })
        toast.success('Vehicle updated')
      } else {
        await api('/vehicles', { method: 'POST', body: payload })
        toast.success('Vehicle created')
      }
      setDialogOpen(false)
      refetch()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to save vehicle')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Vehicle Registry"
        description="Master list of fleet vehicles."
        actions={
          canWrite && (
            <Button onClick={openCreate}>
              <Plus className="mr-1 size-4" /> Add Vehicle
            </Button>
          )
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            placeholder="Search reg. no or name..."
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
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="w-[140px]">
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
        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="createdAt">Newest</SelectItem>
            <SelectItem value="name">Name</SelectItem>
            <SelectItem value="registrationNumber">Reg. Number</SelectItem>
            <SelectItem value="odometer">Odometer</SelectItem>
            <SelectItem value="acquisitionCost">Acq. Cost</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Reg. Number</TableHead>
              <TableHead>Name / Model</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Capacity (kg)</TableHead>
              <TableHead className="text-right">Odometer</TableHead>
              <TableHead>Region</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading &&
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={8}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!loading && data?.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground">
                  No vehicles found.
                </TableCell>
              </TableRow>
            )}
            {!loading &&
              data?.map((v) => (
                <TableRow key={v.id}>
                  <TableCell className="font-medium">{v.registrationNumber}</TableCell>
                  <TableCell>{v.name}</TableCell>
                  <TableCell>{titleCase(v.type)}</TableCell>
                  <TableCell className="text-right">{formatNumber(v.maxLoadCapacity)}</TableCell>
                  <TableCell className="text-right">{formatNumber(v.odometer)}</TableCell>
                  <TableCell>{v.region ?? '—'}</TableCell>
                  <TableCell>
                    <StatusBadge status={v.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDocVehicle(v)}
                      title="Documents"
                    >
                      <FileText className="size-4" />
                    </Button>
                    {canWrite && (
                      <>
                        <Button variant="ghost" size="icon" onClick={() => openEdit(v)} title="Edit">
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteTarget(v)}
                          title="Delete"
                        >
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Vehicle' : 'Add Vehicle'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Registration Number</Label>
              <Input
                value={form.registrationNumber}
                onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Name / Model</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Type</Label>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as VehicleType })}>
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
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as VehicleStatus })}>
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
            <div className="space-y-2">
              <Label>Max Load Capacity (kg)</Label>
              <Input
                type="number"
                min="0"
                value={form.maxLoadCapacity}
                onChange={(e) => setForm({ ...form, maxLoadCapacity: e.target.value })}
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
              <Label>Acquisition Cost</Label>
              <Input
                type="number"
                min="0"
                value={form.acquisitionCost}
                onChange={(e) => setForm({ ...form, acquisitionCost: e.target.value })}
              />
            </div>
            <div className="space-y-2">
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
                {editing ? 'Save changes' : 'Create vehicle'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete vehicle?"
        description={`This will permanently remove ${deleteTarget?.registrationNumber}. This cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => api(`/vehicles/${deleteTarget!.id}`, { method: 'DELETE' })}
        onDone={() => {
          toast.success('Vehicle deleted')
          setDeleteTarget(null)
          refetch()
        }}
      />

      {docVehicle && (
        <VehicleDocumentsDialog
          vehicle={docVehicle}
          canWrite={canWrite}
          onOpenChange={(open) => !open && setDocVehicle(null)}
        />
      )}
    </div>
  )
}
