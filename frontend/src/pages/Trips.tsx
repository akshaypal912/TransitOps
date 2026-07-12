import { useState } from 'react'
import { Loader2, MoreHorizontal, Plus, Search, Send, CheckCircle2, XCircle, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { api, apiData, ApiError } from '@/lib/api'
import { useFetch } from '@/hooks/useFetch'
import { useAuth } from '@/context/AuthContext'
import { can } from '@/lib/permissions'
import { daysUntil, formatCurrency, formatNumber, titleCase } from '@/lib/format'
import type { Driver, Trip, TripStatus, Vehicle } from '@/types'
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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

const STATUSES: TripStatus[] = ['DRAFT', 'DISPATCHED', 'COMPLETED', 'CANCELLED']
const ALL = '__all__'

interface CreateForm {
  source: string
  destination: string
  vehicleId: string
  driverId: string
  cargoWeight: string
  plannedDistance: string
  revenue: string
  notes: string
}

const emptyCreate: CreateForm = {
  source: '',
  destination: '',
  vehicleId: '',
  driverId: '',
  cargoWeight: '',
  plannedDistance: '',
  revenue: '0',
  notes: '',
}

function driverEligible(d: Driver): boolean {
  return d.status === 'AVAILABLE' && daysUntil(d.licenseExpiry) >= 0
}

export default function TripsPage() {
  const { user } = useAuth()
  const canWrite = can(user?.role, 'tripManagers')

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState(ALL)

  const { data, loading, refetch } = useFetch<Trip[]>(
    () =>
      apiData<Trip[]>('/trips', {
        params: { search: search || undefined, status: status === ALL ? undefined : status },
      }),
    [search, status],
  )

  // Selection pools (only loaded when creating).
  const [createOpen, setCreateOpen] = useState(false)
  const { data: vehicles } = useFetch<Vehicle[]>(
    () => apiData<Vehicle[]>('/vehicles', { params: { status: 'AVAILABLE' } }),
    [createOpen],
  )
  const { data: drivers } = useFetch<Driver[]>(
    () => apiData<Driver[]>('/drivers', { params: { status: 'AVAILABLE' } }),
    [createOpen],
  )
  const eligibleDrivers = (drivers ?? []).filter(driverEligible)

  const [form, setForm] = useState<CreateForm>(emptyCreate)
  const [saving, setSaving] = useState(false)

  const selectedVehicle = vehicles?.find((v) => v.id === form.vehicleId)
  const overCapacity =
    selectedVehicle && form.cargoWeight
      ? Number(form.cargoWeight) > selectedVehicle.maxLoadCapacity
      : false

  // Action dialogs
  const [completeTarget, setCompleteTarget] = useState<Trip | null>(null)
  const [completeForm, setCompleteForm] = useState({ finalOdometer: '', fuelConsumed: '', revenue: '' })
  const [completing, setCompleting] = useState(false)
  const [cancelTarget, setCancelTarget] = useState<Trip | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Trip | null>(null)

  function openCreate() {
    setForm(emptyCreate)
    setCreateOpen(true)
  }

  async function handleCreate(dispatch: boolean) {
    setSaving(true)
    const payload = {
      source: form.source,
      destination: form.destination,
      vehicleId: form.vehicleId,
      driverId: form.driverId,
      cargoWeight: Number(form.cargoWeight),
      plannedDistance: Number(form.plannedDistance),
      revenue: Number(form.revenue) || 0,
      notes: form.notes || null,
      dispatch,
    }
    try {
      await api('/trips', { method: 'POST', body: payload })
      toast.success(dispatch ? 'Trip created & dispatched' : 'Trip saved as draft')
      setCreateOpen(false)
      refetch()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to create trip')
    } finally {
      setSaving(false)
    }
  }

  async function handleDispatch(trip: Trip) {
    try {
      await api(`/trips/${trip.id}/dispatch`, { method: 'POST' })
      toast.success('Trip dispatched')
      refetch()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to dispatch')
    }
  }

  async function handleComplete(e: React.FormEvent) {
    e.preventDefault()
    if (!completeTarget) return
    setCompleting(true)
    try {
      await api(`/trips/${completeTarget.id}/complete`, {
        method: 'POST',
        body: {
          finalOdometer: completeForm.finalOdometer ? Number(completeForm.finalOdometer) : undefined,
          fuelConsumed: completeForm.fuelConsumed ? Number(completeForm.fuelConsumed) : undefined,
          revenue: completeForm.revenue ? Number(completeForm.revenue) : undefined,
        },
      })
      toast.success('Trip completed')
      setCompleteTarget(null)
      refetch()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to complete trip')
    } finally {
      setCompleting(false)
    }
  }

  const createValid =
    form.source &&
    form.destination &&
    form.vehicleId &&
    form.driverId &&
    Number(form.cargoWeight) > 0 &&
    Number(form.plannedDistance) > 0 &&
    !overCapacity

  return (
    <div>
      <PageHeader
        title="Trip Management"
        description="Create trips, dispatch, and monitor active deliveries."
        actions={
          canWrite && (
            <Button onClick={openCreate}>
              <Plus className="mr-1 size-4" /> New Trip
            </Button>
          )
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            placeholder="Search source or destination..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[160px]">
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
              <TableHead>Route</TableHead>
              <TableHead>Vehicle</TableHead>
              <TableHead>Driver</TableHead>
              <TableHead className="text-right">Cargo (kg)</TableHead>
              <TableHead className="text-right">Distance (km)</TableHead>
              <TableHead className="text-right">Revenue</TableHead>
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
                  No trips found.
                </TableCell>
              </TableRow>
            )}
            {!loading &&
              data?.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="font-medium">
                    {t.source} → {t.destination}
                  </TableCell>
                  <TableCell>{t.vehicle?.registrationNumber ?? '—'}</TableCell>
                  <TableCell>{t.driver?.name ?? '—'}</TableCell>
                  <TableCell className="text-right">{formatNumber(t.cargoWeight)}</TableCell>
                  <TableCell className="text-right">
                    {formatNumber(t.actualDistance ?? t.plannedDistance)}
                  </TableCell>
                  <TableCell className="text-right">{formatCurrency(t.revenue)}</TableCell>
                  <TableCell>
                    <StatusBadge status={t.status} />
                  </TableCell>
                  {canWrite && (
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {t.status === 'DRAFT' && (
                            <DropdownMenuItem onClick={() => handleDispatch(t)}>
                              <Send className="mr-2 size-4" /> Dispatch
                            </DropdownMenuItem>
                          )}
                          {t.status === 'DISPATCHED' && (
                            <DropdownMenuItem
                              onClick={() => {
                                setCompleteTarget(t)
                                setCompleteForm({
                                  finalOdometer: '',
                                  fuelConsumed: '',
                                  revenue: String(t.revenue),
                                })
                              }}
                            >
                              <CheckCircle2 className="mr-2 size-4" /> Complete
                            </DropdownMenuItem>
                          )}
                          {(t.status === 'DRAFT' || t.status === 'DISPATCHED') && (
                            <DropdownMenuItem onClick={() => setCancelTarget(t)}>
                              <XCircle className="mr-2 size-4" /> Cancel trip
                            </DropdownMenuItem>
                          )}
                          {t.status !== 'DISPATCHED' && (
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={() => setDeleteTarget(t)}
                            >
                              <Trash2 className="mr-2 size-4" /> Delete
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  )}
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </Card>

      {/* Create trip dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New Trip</DialogTitle>
            <DialogDescription>
              Only available vehicles and eligible drivers are selectable.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Source</Label>
              <Input value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Destination</Label>
              <Input
                value={form.destination}
                onChange={(e) => setForm({ ...form, destination: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Vehicle</Label>
              <Select value={form.vehicleId} onValueChange={(v) => setForm({ ...form, vehicleId: v })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select vehicle" />
                </SelectTrigger>
                <SelectContent>
                  {vehicles?.length === 0 && (
                    <div className="px-2 py-1.5 text-sm text-muted-foreground">No available vehicles</div>
                  )}
                  {vehicles?.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.registrationNumber} · {formatNumber(v.maxLoadCapacity)}kg
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Driver</Label>
              <Select value={form.driverId} onValueChange={(v) => setForm({ ...form, driverId: v })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select driver" />
                </SelectTrigger>
                <SelectContent>
                  {eligibleDrivers.length === 0 && (
                    <div className="px-2 py-1.5 text-sm text-muted-foreground">No eligible drivers</div>
                  )}
                  {eligibleDrivers.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name} · {d.licenseCategory}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Cargo Weight (kg)</Label>
              <Input
                type="number"
                min="0"
                value={form.cargoWeight}
                onChange={(e) => setForm({ ...form, cargoWeight: e.target.value })}
              />
              {overCapacity && (
                <p className="text-xs text-destructive">
                  Exceeds capacity ({formatNumber(selectedVehicle?.maxLoadCapacity)}kg)
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Planned Distance (km)</Label>
              <Input
                type="number"
                min="0"
                value={form.plannedDistance}
                onChange={(e) => setForm({ ...form, plannedDistance: e.target.value })}
              />
            </div>
            <div className="space-y-2 col-span-2">
              <Label>Revenue / Fare</Label>
              <Input
                type="number"
                min="0"
                value={form.revenue}
                onChange={(e) => setForm({ ...form, revenue: e.target.value })}
              />
            </div>
            <div className="space-y-2 col-span-2">
              <Label>Notes</Label>
              <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => handleCreate(false)} disabled={!createValid || saving}>
              {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
              Save as Draft
            </Button>
            <Button onClick={() => handleCreate(true)} disabled={!createValid || saving}>
              {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
              Create & Dispatch
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Complete trip dialog */}
      <Dialog open={!!completeTarget} onOpenChange={(o) => !o && setCompleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Complete Trip</DialogTitle>
            <DialogDescription>
              Enter the final odometer and fuel consumed to close out this trip.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleComplete} className="space-y-4">
            <div className="space-y-2">
              <Label>Final Odometer (km)</Label>
              <Input
                type="number"
                min="0"
                value={completeForm.finalOdometer}
                onChange={(e) => setCompleteForm({ ...completeForm, finalOdometer: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Fuel Consumed (liters)</Label>
              <Input
                type="number"
                min="0"
                value={completeForm.fuelConsumed}
                onChange={(e) => setCompleteForm({ ...completeForm, fuelConsumed: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Revenue</Label>
              <Input
                type="number"
                min="0"
                value={completeForm.revenue}
                onChange={(e) => setCompleteForm({ ...completeForm, revenue: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCompleteTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={completing}>
                {completing && <Loader2 className="mr-2 size-4 animate-spin" />}
                Complete Trip
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!cancelTarget}
        onOpenChange={(o) => !o && setCancelTarget(null)}
        title="Cancel this trip?"
        description="The assigned vehicle and driver will be released back to Available."
        confirmLabel="Cancel trip"
        destructive
        onConfirm={() => api(`/trips/${cancelTarget!.id}/cancel`, { method: 'POST' })}
        onDone={() => {
          toast.success('Trip cancelled')
          setCancelTarget(null)
          refetch()
        }}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete this trip?"
        description="This permanently removes the trip record."
        confirmLabel="Delete"
        destructive
        onConfirm={() => api(`/trips/${deleteTarget!.id}`, { method: 'DELETE' })}
        onDone={() => {
          toast.success('Trip deleted')
          setDeleteTarget(null)
          refetch()
        }}
      />
    </div>
  )
}
