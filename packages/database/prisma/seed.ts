import 'dotenv/config'
import bcrypt from 'bcryptjs'
import {
  DriverStatus,
  ExpenseType,
  MaintenanceStatus,
  PrismaClient,
  TripStatus,
  UserRole,
  VehicleStatus,
  VehicleType,
} from '@prisma/client'

const prisma = new PrismaClient()

function daysFromNow(days: number): Date {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d
}

async function main() {
  console.log('Clearing existing data...')
  await prisma.expense.deleteMany()
  await prisma.fuelLog.deleteMany()
  await prisma.maintenanceLog.deleteMany()
  await prisma.trip.deleteMany()
  await prisma.driver.deleteMany()
  await prisma.vehicle.deleteMany()
  await prisma.user.deleteMany()

  // --- Users (one per role) ---
  const password = await bcrypt.hash('password123', 10)
  console.log('Seeding users...')
  const users = await Promise.all(
    [
      { name: 'Admin User', email: 'admin@transitops.dev', role: UserRole.ADMIN },
      { name: 'Fiona Fleet', email: 'fleet@transitops.dev', role: UserRole.FLEET_MANAGER },
      { name: 'Dan Driver', email: 'driver@transitops.dev', role: UserRole.DRIVER },
      { name: 'Sara Safety', email: 'safety@transitops.dev', role: UserRole.SAFETY_OFFICER },
      { name: 'Frank Finance', email: 'finance@transitops.dev', role: UserRole.FINANCIAL_ANALYST },
    ].map((u) =>
      prisma.user.create({ data: { ...u, passwordHash: password } }),
    ),
  )
  const admin = users[0]

  // --- Vehicles ---
  console.log('Seeding vehicles...')
  const van05 = await prisma.vehicle.create({
    data: {
      registrationNumber: 'VAN-05',
      name: 'Ford Transit',
      type: VehicleType.VAN,
      maxLoadCapacity: 500,
      odometer: 42000,
      acquisitionCost: 35000,
      status: VehicleStatus.AVAILABLE,
      region: 'North',
    },
  })
  const truck01 = await prisma.vehicle.create({
    data: {
      registrationNumber: 'TRK-01',
      name: 'Volvo FH16',
      type: VehicleType.TRUCK,
      maxLoadCapacity: 25000,
      odometer: 180000,
      acquisitionCost: 120000,
      status: VehicleStatus.AVAILABLE,
      region: 'South',
    },
  })
  const truck02 = await prisma.vehicle.create({
    data: {
      registrationNumber: 'TRK-02',
      name: 'Scania R500',
      type: VehicleType.TRUCK,
      maxLoadCapacity: 22000,
      odometer: 95000,
      acquisitionCost: 110000,
      status: VehicleStatus.IN_SHOP,
      region: 'North',
    },
  })
  const bus01 = await prisma.vehicle.create({
    data: {
      registrationNumber: 'BUS-01',
      name: 'Mercedes Citaro',
      type: VehicleType.BUS,
      maxLoadCapacity: 8000,
      odometer: 60000,
      acquisitionCost: 90000,
      status: VehicleStatus.AVAILABLE,
      region: 'East',
    },
  })
  const car01 = await prisma.vehicle.create({
    data: {
      registrationNumber: 'CAR-01',
      name: 'Toyota Corolla',
      type: VehicleType.CAR,
      maxLoadCapacity: 400,
      odometer: 22000,
      acquisitionCost: 24000,
      status: VehicleStatus.RETIRED,
      region: 'West',
    },
  })

  // --- Drivers ---
  console.log('Seeding drivers...')
  const alex = await prisma.driver.create({
    data: {
      name: 'Alex Morgan',
      licenseNumber: 'DL-1001',
      licenseCategory: 'C',
      licenseExpiry: daysFromNow(400),
      contactNumber: '+1-555-0101',
      safetyScore: 95,
      status: DriverStatus.AVAILABLE,
      region: 'North',
    },
  })
  const maria = await prisma.driver.create({
    data: {
      name: 'Maria Lopez',
      licenseNumber: 'DL-1002',
      licenseCategory: 'CE',
      licenseExpiry: daysFromNow(20), // expiring soon
      contactNumber: '+1-555-0102',
      safetyScore: 88,
      status: DriverStatus.AVAILABLE,
      region: 'South',
    },
  })
  const john = await prisma.driver.create({
    data: {
      name: 'John Baker',
      licenseNumber: 'DL-1003',
      licenseCategory: 'D',
      licenseExpiry: daysFromNow(-10), // expired
      contactNumber: '+1-555-0103',
      safetyScore: 70,
      status: DriverStatus.OFF_DUTY,
      region: 'East',
    },
  })
  const priya = await prisma.driver.create({
    data: {
      name: 'Priya Singh',
      licenseNumber: 'DL-1004',
      licenseCategory: 'C',
      licenseExpiry: daysFromNow(600),
      contactNumber: '+1-555-0104',
      safetyScore: 60,
      status: DriverStatus.SUSPENDED,
      region: 'West',
    },
  })

  // --- Trips ---
  console.log('Seeding trips...')
  // Completed trip (VAN-05 + Alex) — drives reports.
  await prisma.trip.create({
    data: {
      source: 'Warehouse A',
      destination: 'Depot B',
      vehicleId: van05.id,
      driverId: alex.id,
      cargoWeight: 450,
      plannedDistance: 320,
      actualDistance: 330,
      finalOdometer: 42000, // matches current odometer set below
      fuelConsumed: 41,
      revenue: 1800,
      status: TripStatus.COMPLETED,
      dispatchedAt: daysFromNow(-5),
      completedAt: daysFromNow(-4),
      createdById: admin.id,
    },
  })

  // Active (dispatched) trip: TRK-01 + Maria are On Trip.
  await prisma.trip.create({
    data: {
      source: 'Port City',
      destination: 'Inland Hub',
      vehicleId: truck01.id,
      driverId: maria.id,
      cargoWeight: 18000,
      plannedDistance: 540,
      revenue: 5200,
      status: TripStatus.DISPATCHED,
      dispatchedAt: daysFromNow(-1),
      createdById: admin.id,
    },
  })
  await prisma.vehicle.update({ where: { id: truck01.id }, data: { status: VehicleStatus.ON_TRIP } })
  await prisma.driver.update({ where: { id: maria.id }, data: { status: DriverStatus.ON_TRIP } })

  // Draft (pending) trip.
  await prisma.trip.create({
    data: {
      source: 'City Center',
      destination: 'Airport',
      vehicleId: bus01.id,
      driverId: alex.id,
      cargoWeight: 3000,
      plannedDistance: 45,
      revenue: 600,
      status: TripStatus.DRAFT,
      createdById: admin.id,
    },
  })

  // --- Maintenance ---
  console.log('Seeding maintenance logs...')
  // Open maintenance keeps TRK-02 In Shop.
  await prisma.maintenanceLog.create({
    data: {
      vehicleId: truck02.id,
      title: 'Engine Overhaul',
      description: 'Full engine inspection and parts replacement',
      cost: 3200,
      status: MaintenanceStatus.OPEN,
    },
  })
  // Closed maintenance history for VAN-05.
  await prisma.maintenanceLog.create({
    data: {
      vehicleId: van05.id,
      title: 'Oil Change',
      description: 'Routine oil and filter change',
      cost: 150,
      status: MaintenanceStatus.CLOSED,
      closedAt: daysFromNow(-6),
    },
  })

  // --- Fuel logs ---
  console.log('Seeding fuel logs...')
  await prisma.fuelLog.createMany({
    data: [
      { vehicleId: van05.id, liters: 41, cost: 78, odometer: 42000, date: daysFromNow(-4) },
      { vehicleId: truck01.id, liters: 210, cost: 399, odometer: 180000, date: daysFromNow(-2) },
      { vehicleId: bus01.id, liters: 60, cost: 114, odometer: 60000, date: daysFromNow(-3) },
    ],
  })

  // --- Expenses ---
  console.log('Seeding expenses...')
  await prisma.expense.createMany({
    data: [
      { vehicleId: van05.id, type: ExpenseType.TOLL, amount: 35, description: 'Highway toll', date: daysFromNow(-4) },
      { vehicleId: truck01.id, type: ExpenseType.TOLL, amount: 90, description: 'Bridge toll', date: daysFromNow(-1) },
      { vehicleId: truck01.id, type: ExpenseType.PARKING, amount: 20, description: 'Overnight parking', date: daysFromNow(-1) },
    ],
  })

  // Silence unused-var lint for demo entities kept for clarity.
  void [john, priya, car01, users]

  console.log('\nSeed complete!')
  console.log('Demo login (all users): password123')
  console.log('  admin@transitops.dev      (ADMIN)')
  console.log('  fleet@transitops.dev      (FLEET_MANAGER)')
  console.log('  driver@transitops.dev     (DRIVER)')
  console.log('  safety@transitops.dev     (SAFETY_OFFICER)')
  console.log('  finance@transitops.dev    (FINANCIAL_ANALYST)')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
