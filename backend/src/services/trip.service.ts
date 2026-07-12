import {
  DriverStatus,
  TripStatus,
  VehicleStatus,
  type Driver,
  type Vehicle,
} from '@transitops/database'
import { prisma } from '../lib/prisma.js'
import { badRequest, notFound } from '../utils/errors.js'

interface AssignmentInput {
  vehicleId: string
  driverId: string
  cargoWeight: number
}

/**
 * Validates that a vehicle + driver may be assigned to a trip, enforcing the
 * mandatory business rules. Throws AppError on any violation.
 */
function assertAssignable(vehicle: Vehicle, driver: Driver, cargoWeight: number) {
  // Vehicle rules
  if (vehicle.status === VehicleStatus.RETIRED) {
    throw badRequest('Retired vehicles cannot be assigned to a trip')
  }
  if (vehicle.status === VehicleStatus.IN_SHOP) {
    throw badRequest('Vehicles In Shop cannot be assigned to a trip')
  }
  if (vehicle.status === VehicleStatus.ON_TRIP) {
    throw badRequest('This vehicle is already On Trip and cannot be assigned to another trip')
  }

  // Driver rules
  if (driver.status === DriverStatus.SUSPENDED) {
    throw badRequest('Suspended drivers cannot be assigned to a trip')
  }
  if (driver.status === DriverStatus.ON_TRIP) {
    throw badRequest('This driver is already On Trip and cannot be assigned to another trip')
  }
  if (new Date(driver.licenseExpiry).getTime() < Date.now()) {
    throw badRequest("Driver's license has expired and cannot be assigned to a trip")
  }

  // Capacity rule
  if (cargoWeight > vehicle.maxLoadCapacity) {
    throw badRequest(
      `Cargo weight (${cargoWeight} kg) exceeds the vehicle's maximum load capacity (${vehicle.maxLoadCapacity} kg)`,
    )
  }
}

async function loadAssignment({ vehicleId, driverId, cargoWeight }: AssignmentInput) {
  const [vehicle, driver] = await Promise.all([
    prisma.vehicle.findUnique({ where: { id: vehicleId } }),
    prisma.driver.findUnique({ where: { id: driverId } }),
  ])
  if (!vehicle) throw notFound('Selected vehicle not found')
  if (!driver) throw notFound('Selected driver not found')
  assertAssignable(vehicle, driver, cargoWeight)
  return { vehicle, driver }
}

export interface CreateTripInput {
  source: string
  destination: string
  vehicleId: string
  driverId: string
  cargoWeight: number
  plannedDistance: number
  revenue?: number
  notes?: string | null
  createdById?: string
  dispatch?: boolean
}

export async function createTrip(input: CreateTripInput) {
  await loadAssignment(input)

  return prisma.$transaction(async (tx) => {
    // Re-check availability inside the transaction to avoid races.
    const [vehicle, driver] = await Promise.all([
      tx.vehicle.findUniqueOrThrow({ where: { id: input.vehicleId } }),
      tx.driver.findUniqueOrThrow({ where: { id: input.driverId } }),
    ])
    assertAssignable(vehicle, driver, input.cargoWeight)

    const dispatch = input.dispatch === true
    const trip = await tx.trip.create({
      data: {
        source: input.source,
        destination: input.destination,
        vehicleId: input.vehicleId,
        driverId: input.driverId,
        cargoWeight: input.cargoWeight,
        plannedDistance: input.plannedDistance,
        revenue: input.revenue ?? 0,
        notes: input.notes ?? null,
        createdById: input.createdById ?? null,
        status: dispatch ? TripStatus.DISPATCHED : TripStatus.DRAFT,
        dispatchedAt: dispatch ? new Date() : null,
      },
    })

    if (dispatch) {
      await tx.vehicle.update({ where: { id: vehicle.id }, data: { status: VehicleStatus.ON_TRIP } })
      await tx.driver.update({ where: { id: driver.id }, data: { status: DriverStatus.ON_TRIP } })
    }

    return trip
  })
}

export async function dispatchTrip(tripId: string) {
  return prisma.$transaction(async (tx) => {
    const trip = await tx.trip.findUnique({ where: { id: tripId } })
    if (!trip) throw notFound('Trip not found')
    if (trip.status !== TripStatus.DRAFT) {
      throw badRequest(`Only Draft trips can be dispatched (current status: ${trip.status})`)
    }

    const [vehicle, driver] = await Promise.all([
      tx.vehicle.findUniqueOrThrow({ where: { id: trip.vehicleId } }),
      tx.driver.findUniqueOrThrow({ where: { id: trip.driverId } }),
    ])
    assertAssignable(vehicle, driver, trip.cargoWeight)

    await tx.vehicle.update({ where: { id: vehicle.id }, data: { status: VehicleStatus.ON_TRIP } })
    await tx.driver.update({ where: { id: driver.id }, data: { status: DriverStatus.ON_TRIP } })

    return tx.trip.update({
      where: { id: tripId },
      data: { status: TripStatus.DISPATCHED, dispatchedAt: new Date() },
    })
  })
}

export interface CompleteTripInput {
  finalOdometer?: number
  fuelConsumed?: number
  revenue?: number
}

export async function completeTrip(tripId: string, input: CompleteTripInput) {
  return prisma.$transaction(async (tx) => {
    const trip = await tx.trip.findUnique({ where: { id: tripId } })
    if (!trip) throw notFound('Trip not found')
    if (trip.status !== TripStatus.DISPATCHED) {
      throw badRequest(`Only Dispatched trips can be completed (current status: ${trip.status})`)
    }

    const vehicle = await tx.vehicle.findUniqueOrThrow({ where: { id: trip.vehicleId } })

    let actualDistance = trip.actualDistance ?? trip.plannedDistance
    if (input.finalOdometer !== undefined) {
      if (input.finalOdometer < vehicle.odometer) {
        throw badRequest(
          `Final odometer (${input.finalOdometer}) cannot be less than the vehicle's current odometer (${vehicle.odometer})`,
        )
      }
      actualDistance = input.finalOdometer - vehicle.odometer
      await tx.vehicle.update({ where: { id: vehicle.id }, data: { odometer: input.finalOdometer } })
    }

    // Restore statuses to Available.
    await tx.vehicle.update({ where: { id: trip.vehicleId }, data: { status: VehicleStatus.AVAILABLE } })
    await tx.driver.update({ where: { id: trip.driverId }, data: { status: DriverStatus.AVAILABLE } })

    return tx.trip.update({
      where: { id: tripId },
      data: {
        status: TripStatus.COMPLETED,
        completedAt: new Date(),
        finalOdometer: input.finalOdometer ?? trip.finalOdometer,
        fuelConsumed: input.fuelConsumed ?? trip.fuelConsumed,
        actualDistance,
        revenue: input.revenue ?? trip.revenue,
      },
    })
  })
}

export async function cancelTrip(tripId: string) {
  return prisma.$transaction(async (tx) => {
    const trip = await tx.trip.findUnique({ where: { id: tripId } })
    if (!trip) throw notFound('Trip not found')
    if (trip.status === TripStatus.COMPLETED) {
      throw badRequest('Completed trips cannot be cancelled')
    }
    if (trip.status === TripStatus.CANCELLED) {
      throw badRequest('Trip is already cancelled')
    }

    // A dispatched trip holds the vehicle/driver On Trip — restore them.
    if (trip.status === TripStatus.DISPATCHED) {
      await tx.vehicle.update({ where: { id: trip.vehicleId }, data: { status: VehicleStatus.AVAILABLE } })
      await tx.driver.update({ where: { id: trip.driverId }, data: { status: DriverStatus.AVAILABLE } })
    }

    return tx.trip.update({
      where: { id: tripId },
      data: { status: TripStatus.CANCELLED, cancelledAt: new Date() },
    })
  })
}
