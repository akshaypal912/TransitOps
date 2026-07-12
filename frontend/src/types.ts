export type UserRole =
  | 'ADMIN'
  | 'VEHICLE_MANAGER'
  | 'DRIVER_MANAGER'
  | 'TRIP_MANAGER'
  | 'MAINTENANCE_MANAGER'
  | 'FINANCE_MANAGER'

export type VehicleType = 'TRUCK' | 'VAN' | 'CAR' | 'BUS' | 'TRAILER' | 'BIKE'
export type VehicleStatus = 'AVAILABLE' | 'ON_TRIP' | 'IN_SHOP' | 'RETIRED'
export type DriverStatus = 'AVAILABLE' | 'ON_TRIP' | 'OFF_DUTY' | 'SUSPENDED'
export type TripStatus = 'DRAFT' | 'DISPATCHED' | 'COMPLETED' | 'CANCELLED'
export type MaintenanceStatus = 'OPEN' | 'CLOSED'
export type ExpenseType = 'TOLL' | 'PARKING' | 'FINE' | 'MAINTENANCE' | 'OTHER'
export type DocumentType =
  | 'REGISTRATION'
  | 'INSURANCE'
  | 'PERMIT'
  | 'POLLUTION'
  | 'FITNESS'
  | 'OTHER'

export interface User {
  id: string
  name: string
  email: string
  role: UserRole
}

export interface AdminUser {
  id: string
  name: string
  email: string
  role: UserRole
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface Vehicle {
  id: string
  registrationNumber: string
  name: string
  type: VehicleType
  maxLoadCapacity: number
  odometer: number
  acquisitionCost: number
  status: VehicleStatus
  region: string | null
  createdAt: string
  updatedAt: string
}

export interface Driver {
  id: string
  name: string
  licenseNumber: string
  licenseCategory: string
  licenseExpiry: string
  contactNumber: string
  safetyScore: number
  status: DriverStatus
  region: string | null
  createdAt: string
  updatedAt: string
}

export interface TripRef {
  id: string
  registrationNumber?: string
  name?: string
  type?: VehicleType
  licenseNumber?: string
}

export interface Trip {
  id: string
  source: string
  destination: string
  cargoWeight: number
  plannedDistance: number
  actualDistance: number | null
  finalOdometer: number | null
  fuelConsumed: number | null
  revenue: number
  status: TripStatus
  notes: string | null
  dispatchedAt: string | null
  completedAt: string | null
  cancelledAt: string | null
  vehicleId: string
  driverId: string
  vehicle?: { id: string; registrationNumber: string; name: string; type: VehicleType }
  driver?: { id: string; name: string; licenseNumber: string }
  createdBy?: { id: string; name: string } | null
  createdAt: string
  updatedAt: string
}

export interface MaintenanceLog {
  id: string
  title: string
  description: string | null
  cost: number
  status: MaintenanceStatus
  openedAt: string
  closedAt: string | null
  vehicleId: string
  vehicle?: { id: string; registrationNumber: string; name: string }
  createdAt: string
  updatedAt: string
}

export interface FuelLog {
  id: string
  liters: number
  cost: number
  odometer: number | null
  date: string
  vehicleId: string
  tripId: string | null
  vehicle?: { id: string; registrationNumber: string; name: string }
}

export interface Expense {
  id: string
  type: ExpenseType
  amount: number
  description: string | null
  date: string
  vehicleId: string | null
  tripId: string | null
  vehicle?: { id: string; registrationNumber: string; name: string }
}

export interface VehicleDocument {
  id: string
  type: DocumentType
  documentNumber: string | null
  issueDate: string | null
  expiryDate: string | null
  fileName: string
  storedName: string
  mimeType: string
  fileSize: number
  vehicleId: string
  uploadedBy?: { id: string; name: string; email: string } | null
  createdAt: string
  updatedAt: string
}

export interface DashboardData {
  kpis: {
    activeVehicles: number
    availableVehicles: number
    inMaintenance: number
    retiredVehicles: number
    totalVehicles: number
    activeTrips: number
    pendingTrips: number
    driversOnDuty: number
    driversAvailable: number
    fleetUtilization: number
    expiringLicenses: number
  }
  vehicleStatusBreakdown: Record<VehicleStatus, number>
  recentTrips: Trip[]
}

export interface VehicleReportRow {
  vehicleId: string
  registrationNumber: string
  name: string
  type: string
  status: VehicleStatus
  acquisitionCost: number
  totalDistance: number
  totalFuelLiters: number
  fuelCost: number
  maintenanceCost: number
  otherExpenses: number
  operationalCost: number
  revenue: number
  fuelEfficiency: number | null
  roi: number | null
  completedTrips: number
}

export interface FleetSummary {
  totalVehicles: number
  retiredVehicles: number
  fleetUtilization: number
  totalDistance: number
  totalFuelLiters: number
  averageFuelEfficiency: number | null
  totalOperationalCost: number
  totalRevenue: number
  overallRoi: number | null
}

export interface ReportData {
  summary: FleetSummary
  vehicles: VehicleReportRow[]
}
