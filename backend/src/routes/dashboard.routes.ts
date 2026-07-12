import { Router } from 'express'
import {
  DriverStatus,
  Prisma,
  TripStatus,
  VehicleStatus,
  VehicleType,
} from '@transitops/database'
import { prisma } from '../lib/prisma.js'
import { authenticate } from '../middleware/auth.js'
import { asyncHandler } from '../utils/errors.js'

const router = Router()
router.use(authenticate)

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { type, region, status } = req.query as Record<string, string>

    const vehicleWhere: Prisma.VehicleWhereInput = {}
    if (type) vehicleWhere.type = type as VehicleType
    if (region) vehicleWhere.region = region
    if (status) vehicleWhere.status = status as VehicleStatus

    const [
      totalVehicles,
      availableVehicles,
      onTripVehicles,
      inShopVehicles,
      retiredVehicles,
      activeTrips,
      pendingTrips,
      driversOnTrip,
      driversAvailable,
      expiringLicenses,
      recentTrips,
    ] = await Promise.all([
      prisma.vehicle.count({ where: vehicleWhere }),
      prisma.vehicle.count({ where: { ...vehicleWhere, status: VehicleStatus.AVAILABLE } }),
      prisma.vehicle.count({ where: { ...vehicleWhere, status: VehicleStatus.ON_TRIP } }),
      prisma.vehicle.count({ where: { ...vehicleWhere, status: VehicleStatus.IN_SHOP } }),
      prisma.vehicle.count({ where: { ...vehicleWhere, status: VehicleStatus.RETIRED } }),
      prisma.trip.count({ where: { status: TripStatus.DISPATCHED } }),
      prisma.trip.count({ where: { status: TripStatus.DRAFT } }),
      prisma.driver.count({ where: { status: DriverStatus.ON_TRIP } }),
      prisma.driver.count({ where: { status: DriverStatus.AVAILABLE } }),
      prisma.driver.count({
        where: { licenseExpiry: { lte: daysFromNow(30) }, status: { not: DriverStatus.SUSPENDED } },
      }),
      prisma.trip.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        include: {
          vehicle: { select: { registrationNumber: true, name: true } },
          driver: { select: { name: true } },
        },
      }),
    ])

    const activeFleet = totalVehicles - retiredVehicles
    const fleetUtilization = activeFleet > 0 ? Math.round((onTripVehicles / activeFleet) * 1000) / 10 : 0

    res.json({
      data: {
        kpis: {
          activeVehicles: onTripVehicles,
          availableVehicles,
          inMaintenance: inShopVehicles,
          retiredVehicles,
          totalVehicles,
          activeTrips,
          pendingTrips,
          driversOnDuty: driversOnTrip,
          driversAvailable,
          fleetUtilization,
          expiringLicenses,
        },
        vehicleStatusBreakdown: {
          AVAILABLE: availableVehicles,
          ON_TRIP: onTripVehicles,
          IN_SHOP: inShopVehicles,
          RETIRED: retiredVehicles,
        },
        recentTrips,
      },
    })
  }),
)

function daysFromNow(days: number): Date {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d
}

export default router
