import { TripStatus, VehicleStatus } from '@transitops/database'
import { prisma } from '../lib/prisma.js'

export interface VehicleReportRow {
  vehicleId: string
  registrationNumber: string
  name: string
  type: string
  status: VehicleStatus
  acquisitionCost: number
  totalDistance: number // km, from completed trips
  totalFuelLiters: number // liters (fuel logs + trip fuelConsumed)
  fuelCost: number
  maintenanceCost: number
  otherExpenses: number
  operationalCost: number // fuel + maintenance + other
  revenue: number
  fuelEfficiency: number | null // km per liter
  roi: number | null // (revenue - (maintenance + fuel)) / acquisitionCost
  completedTrips: number
}

export async function buildVehicleReport(): Promise<VehicleReportRow[]> {
  const vehicles = await prisma.vehicle.findMany({
    include: {
      trips: { where: { status: TripStatus.COMPLETED } },
      fuelLogs: true,
      maintenanceLogs: true,
      expenses: true,
    },
    orderBy: { createdAt: 'asc' },
  })

  return vehicles.map((v) => {
    const totalDistance = v.trips.reduce((sum, t) => sum + (t.actualDistance ?? 0), 0)
    const tripFuel = v.trips.reduce((sum, t) => sum + (t.fuelConsumed ?? 0), 0)
    const logFuel = v.fuelLogs.reduce((sum, f) => sum + f.liters, 0)
    const totalFuelLiters = tripFuel + logFuel

    const fuelCost = v.fuelLogs.reduce((sum, f) => sum + f.cost, 0)
    const maintenanceCost = v.maintenanceLogs.reduce((sum, m) => sum + m.cost, 0)
    const otherExpenses = v.expenses.reduce((sum, e) => sum + e.amount, 0)
    const operationalCost = fuelCost + maintenanceCost + otherExpenses
    const revenue = v.trips.reduce((sum, t) => sum + t.revenue, 0)

    const fuelEfficiency = totalFuelLiters > 0 ? totalDistance / totalFuelLiters : null
    const roi =
      v.acquisitionCost > 0 ? (revenue - (maintenanceCost + fuelCost)) / v.acquisitionCost : null

    return {
      vehicleId: v.id,
      registrationNumber: v.registrationNumber,
      name: v.name,
      type: v.type,
      status: v.status,
      acquisitionCost: v.acquisitionCost,
      totalDistance: round(totalDistance),
      totalFuelLiters: round(totalFuelLiters),
      fuelCost: round(fuelCost),
      maintenanceCost: round(maintenanceCost),
      otherExpenses: round(otherExpenses),
      operationalCost: round(operationalCost),
      revenue: round(revenue),
      fuelEfficiency: fuelEfficiency === null ? null : round(fuelEfficiency),
      roi: roi === null ? null : round(roi, 3),
      completedTrips: v.trips.length,
    }
  })
}

export interface FleetSummary {
  totalVehicles: number
  retiredVehicles: number
  fleetUtilization: number // %
  totalDistance: number
  totalFuelLiters: number
  averageFuelEfficiency: number | null
  totalOperationalCost: number
  totalRevenue: number
  overallRoi: number | null
}

export async function buildFleetSummary(rows: VehicleReportRow[]): Promise<FleetSummary> {
  const onTrip = await prisma.vehicle.count({ where: { status: VehicleStatus.ON_TRIP } })
  const totalVehicles = rows.length
  const retiredVehicles = rows.filter((r) => r.status === VehicleStatus.RETIRED).length
  const activeFleet = totalVehicles - retiredVehicles

  const totalDistance = rows.reduce((s, r) => s + r.totalDistance, 0)
  const totalFuelLiters = rows.reduce((s, r) => s + r.totalFuelLiters, 0)
  const totalOperationalCost = rows.reduce((s, r) => s + r.operationalCost, 0)
  const totalRevenue = rows.reduce((s, r) => s + r.revenue, 0)
  const totalMaintenance = rows.reduce((s, r) => s + r.maintenanceCost, 0)
  const totalFuelCost = rows.reduce((s, r) => s + r.fuelCost, 0)
  const totalAcquisition = rows.reduce((s, r) => s + r.acquisitionCost, 0)

  return {
    totalVehicles,
    retiredVehicles,
    fleetUtilization: activeFleet > 0 ? round((onTrip / activeFleet) * 100, 1) : 0,
    totalDistance: round(totalDistance),
    totalFuelLiters: round(totalFuelLiters),
    averageFuelEfficiency: totalFuelLiters > 0 ? round(totalDistance / totalFuelLiters) : null,
    totalOperationalCost: round(totalOperationalCost),
    totalRevenue: round(totalRevenue),
    overallRoi:
      totalAcquisition > 0
        ? round((totalRevenue - (totalMaintenance + totalFuelCost)) / totalAcquisition, 3)
        : null,
  }
}

export function toCsv(rows: VehicleReportRow[]): string {
  const headers = [
    'Registration Number',
    'Name',
    'Type',
    'Status',
    'Acquisition Cost',
    'Completed Trips',
    'Total Distance (km)',
    'Total Fuel (L)',
    'Fuel Cost',
    'Maintenance Cost',
    'Other Expenses',
    'Operational Cost',
    'Revenue',
    'Fuel Efficiency (km/L)',
    'ROI',
  ]
  const lines = rows.map((r) =>
    [
      r.registrationNumber,
      r.name,
      r.type,
      r.status,
      r.acquisitionCost,
      r.completedTrips,
      r.totalDistance,
      r.totalFuelLiters,
      r.fuelCost,
      r.maintenanceCost,
      r.otherExpenses,
      r.operationalCost,
      r.revenue,
      r.fuelEfficiency ?? 'N/A',
      r.roi ?? 'N/A',
    ]
      .map(csvCell)
      .join(','),
  )
  return [headers.map(csvCell).join(','), ...lines].join('\n')
}

function csvCell(value: string | number): string {
  const s = String(value)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function round(value: number, dp = 2): number {
  const f = 10 ** dp
  return Math.round(value * f) / f
}
