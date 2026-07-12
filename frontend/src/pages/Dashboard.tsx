import { useState } from 'react'
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as ReTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Activity,
  AlertTriangle,
  Bus,
  CheckCircle2,
  Clock,
  Gauge,
  UserCheck,
  Wrench,
} from 'lucide-react'
import { apiData } from '@/lib/api'
import { useFetch } from '@/hooks/useFetch'
import type { DashboardData, VehicleType } from '@/types'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
import { titleCase } from '@/lib/format'

const VEHICLE_TYPES: VehicleType[] = ['TRUCK', 'VAN', 'CAR', 'BUS', 'TRAILER', 'BIKE']
const STATUS_COLORS: Record<string, string> = {
  AVAILABLE: '#10b981',
  ON_TRIP: '#3b82f6',
  IN_SHOP: '#f59e0b',
  RETIRED: '#71717a',
}
const ALL = '__all__'

function KpiCard({
  title,
  value,
  icon: Icon,
  accent,
}: {
  title: string
  value: string | number
  icon: React.ComponentType<{ className?: string }>
  accent: string
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 py-1">
        <div className={`flex size-11 items-center justify-center rounded-lg ${accent}`}>
          <Icon className="size-5" />
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="text-2xl font-semibold">{value}</p>
        </div>
      </CardContent>
    </Card>
  )
}

export default function DashboardPage() {
  const [type, setType] = useState<string>(ALL)
  const [region, setRegion] = useState<string>('')

  const { data, loading } = useFetch<DashboardData>(
    () =>
      apiData<DashboardData>('/dashboard', {
        params: { type: type === ALL ? undefined : type, region: region || undefined },
      }),
    [type, region],
  )

  const kpis = data?.kpis
  const breakdown = data?.vehicleStatusBreakdown
  const barData = breakdown
    ? Object.entries(breakdown).map(([name, value]) => ({ name: titleCase(name), key: name, value }))
    : []

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Fleet operations overview and key performance indicators."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={type} onValueChange={setType}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Vehicle type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All types</SelectItem>
                {VEHICLE_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {titleCase(t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={region || ALL} onValueChange={(v) => setRegion(v === ALL ? '' : v)}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Region" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All regions</SelectItem>
                {['North', 'South', 'East', 'West'].map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      />

      {loading || !kpis ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard title="Active Vehicles" value={kpis.activeVehicles} icon={Activity} accent="bg-blue-500/15 text-blue-500" />
            <KpiCard title="Available Vehicles" value={kpis.availableVehicles} icon={CheckCircle2} accent="bg-emerald-500/15 text-emerald-500" />
            <KpiCard title="In Maintenance" value={kpis.inMaintenance} icon={Wrench} accent="bg-amber-500/15 text-amber-500" />
            <KpiCard title="Fleet Utilization" value={`${kpis.fleetUtilization}%`} icon={Gauge} accent="bg-violet-500/15 text-violet-500" />
            <KpiCard title="Active Trips" value={kpis.activeTrips} icon={Bus} accent="bg-blue-500/15 text-blue-500" />
            <KpiCard title="Pending Trips" value={kpis.pendingTrips} icon={Clock} accent="bg-zinc-500/15 text-zinc-500" />
            <KpiCard title="Drivers On Duty" value={kpis.driversOnDuty} icon={UserCheck} accent="bg-emerald-500/15 text-emerald-500" />
            <KpiCard title="Expiring Licenses" value={kpis.expiringLicenses} icon={AlertTriangle} accent="bg-red-500/15 text-red-500" />
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Vehicles by Status</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={barData}>
                    <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} width={28} />
                    <ReTooltip
                      contentStyle={{
                        background: 'var(--popover)',
                        border: '1px solid var(--border)',
                        borderRadius: 8,
                        color: 'var(--popover-foreground)',
                      }}
                    />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                      {barData.map((entry) => (
                        <Cell key={entry.key} fill={STATUS_COLORS[entry.key]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Fleet Composition</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie
                      data={barData.filter((d) => d.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={2}
                    >
                      {barData.map((entry) => (
                        <Cell key={entry.key} fill={STATUS_COLORS[entry.key]} />
                      ))}
                    </Pie>
                    <ReTooltip
                      contentStyle={{
                        background: 'var(--popover)',
                        border: '1px solid var(--border)',
                        borderRadius: 8,
                        color: 'var(--popover-foreground)',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="mt-2 flex flex-wrap justify-center gap-4">
                  {barData.map((entry) => (
                    <div key={entry.key} className="flex items-center gap-1.5 text-sm">
                      <span
                        className="size-3 rounded-full"
                        style={{ backgroundColor: STATUS_COLORS[entry.key] }}
                      />
                      {entry.name} ({entry.value})
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Recent Trips</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Route</TableHead>
                    <TableHead>Vehicle</TableHead>
                    <TableHead>Driver</TableHead>
                    <TableHead className="text-right">Cargo (kg)</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data?.recentTrips.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="py-10 text-center">
                        <Bus className="mx-auto mb-2 size-8 text-muted-foreground/40" />
                        <p className="text-sm text-muted-foreground">No trips recorded yet.</p>
                      </TableCell>
                    </TableRow>
                  )}
                  {data?.recentTrips.map((trip) => (
                    <TableRow key={trip.id}>
                      <TableCell className="font-medium">
                        {trip.source} → {trip.destination}
                      </TableCell>
                      <TableCell>{trip.vehicle?.registrationNumber ?? '—'}</TableCell>
                      <TableCell>{trip.driver?.name ?? '—'}</TableCell>
                      <TableCell className="text-right">{trip.cargoWeight}</TableCell>
                      <TableCell>
                        <StatusBadge status={trip.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
