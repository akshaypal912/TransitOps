import { useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as ReTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Download, FileText, Gauge, Loader2, TrendingUp, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import { apiData, getToken } from '@/lib/api'
import { useFetch } from '@/hooks/useFetch'
import { formatCurrency, formatNumber } from '@/lib/format'
import type { ReportData } from '@/types'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'

const tooltipStyle = {
  background: 'var(--popover)',
  border: '1px solid var(--border)',
  borderRadius: 8,
  color: 'var(--popover-foreground)',
}

function SummaryCard({
  title,
  value,
  icon: Icon,
  accent,
}: {
  title: string
  value: string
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
          <p className="text-xl font-semibold">{value}</p>
        </div>
      </CardContent>
    </Card>
  )
}

const EXPORTS = {
  csv: { path: '/api/reports/export.csv', filename: 'transitops-vehicle-report.csv' },
  pdf: { path: '/api/reports/export.pdf', filename: 'transitops-fleet-report.pdf' },
} as const

type ExportFormat = keyof typeof EXPORTS

export default function ReportsPage() {
  const { data, loading } = useFetch<ReportData>(() => apiData<ReportData>('/reports'), [])
  const [downloading, setDownloading] = useState<ExportFormat | null>(null)

  async function handleExport(format: ExportFormat) {
    const { path, filename } = EXPORTS[format]
    setDownloading(format)
    try {
      const res = await fetch(path, {
        headers: { Authorization: `Bearer ${getToken()}` },
      })
      if (!res.ok) throw new Error('Export failed')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      toast.success(`${format.toUpperCase()} exported`)
    } catch {
      toast.error('Failed to export report')
    } finally {
      setDownloading(null)
    }
  }

  const summary = data?.summary
  const chartData = (data?.vehicles ?? []).map((v) => ({
    name: v.registrationNumber,
    revenue: v.revenue,
    operationalCost: v.operationalCost,
    fuelEfficiency: v.fuelEfficiency ?? 0,
    roi: v.roi ?? 0,
  }))

  return (
    <div>
      <PageHeader
        title="Reports & Analytics"
        description="Fuel efficiency, operational cost, and vehicle ROI."
        actions={
          <div className="flex items-center gap-2">
            <Button
              onClick={() => handleExport('csv')}
              disabled={downloading !== null}
              variant="outline"
            >
              {downloading === 'csv' ? (
                <Loader2 className="mr-1 size-4 animate-spin" />
              ) : (
                <Download className="mr-1 size-4" />
              )}
              Export CSV
            </Button>
            <Button onClick={() => handleExport('pdf')} disabled={downloading !== null}>
              {downloading === 'pdf' ? (
                <Loader2 className="mr-1 size-4 animate-spin" />
              ) : (
                <FileText className="mr-1 size-4" />
              )}
              Export PDF
            </Button>
          </div>
        }
      />

      {loading || !summary ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryCard
              title="Total Revenue"
              value={formatCurrency(summary.totalRevenue)}
              icon={TrendingUp}
              accent="bg-emerald-500/15 text-emerald-500"
            />
            <SummaryCard
              title="Operational Cost"
              value={formatCurrency(summary.totalOperationalCost)}
              icon={Wallet}
              accent="bg-amber-500/15 text-amber-500"
            />
            <SummaryCard
              title="Avg Fuel Efficiency"
              value={
                summary.averageFuelEfficiency !== null
                  ? `${formatNumber(summary.averageFuelEfficiency, 2)} km/L`
                  : 'N/A'
              }
              icon={Gauge}
              accent="bg-blue-500/15 text-blue-500"
            />
            <SummaryCard
              title="Overall ROI"
              value={summary.overallRoi !== null ? `${formatNumber(summary.overallRoi * 100, 1)}%` : 'N/A'}
              icon={TrendingUp}
              accent="bg-violet-500/15 text-violet-500"
            />
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Revenue vs Operational Cost</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
                    <YAxis tickLine={false} axisLine={false} fontSize={12} width={44} />
                    <ReTooltip contentStyle={tooltipStyle} />
                    <Legend />
                    <Bar dataKey="revenue" name="Revenue" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="operationalCost" name="Op. Cost" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Fuel Efficiency (km/L)</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
                    <YAxis tickLine={false} axisLine={false} fontSize={12} width={36} />
                    <ReTooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="fuelEfficiency" name="km/L" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Per-Vehicle Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vehicle</TableHead>
                    <TableHead className="text-right">Trips</TableHead>
                    <TableHead className="text-right">Distance (km)</TableHead>
                    <TableHead className="text-right">Fuel (L)</TableHead>
                    <TableHead className="text-right">Efficiency</TableHead>
                    <TableHead className="text-right">Op. Cost</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                    <TableHead className="text-right">ROI</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data?.vehicles.map((v) => (
                    <TableRow key={v.vehicleId}>
                      <TableCell className="font-medium">{v.registrationNumber}</TableCell>
                      <TableCell className="text-right">{v.completedTrips}</TableCell>
                      <TableCell className="text-right">{formatNumber(v.totalDistance)}</TableCell>
                      <TableCell className="text-right">{formatNumber(v.totalFuelLiters, 1)}</TableCell>
                      <TableCell className="text-right">
                        {v.fuelEfficiency !== null ? `${formatNumber(v.fuelEfficiency, 2)} km/L` : 'N/A'}
                      </TableCell>
                      <TableCell className="text-right">{formatCurrency(v.operationalCost)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(v.revenue)}</TableCell>
                      <TableCell className="text-right">
                        {v.roi !== null ? `${formatNumber(v.roi * 100, 1)}%` : 'N/A'}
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
