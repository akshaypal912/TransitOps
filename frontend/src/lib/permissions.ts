import type { UserRole } from '@/types'

export const ROLE_GROUPS: Record<string, UserRole[]> = {
  vehicleManagers: ['ADMIN', 'VEHICLE_MANAGER'],
  driverManagers: ['ADMIN', 'DRIVER_MANAGER'],
  tripManagers: ['ADMIN', 'TRIP_MANAGER'],
  maintenanceManagers: ['ADMIN', 'MAINTENANCE_MANAGER'],
  financeManagers: ['ADMIN', 'FINANCE_MANAGER'],
  admins: ['ADMIN'],
}

export function can(role: UserRole | undefined, group: keyof typeof ROLE_GROUPS): boolean {
  if (!role) return false
  return ROLE_GROUPS[group].includes(role)
}

export function isAdmin(role: UserRole | undefined): boolean {
  return role === 'ADMIN'
}

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Admin',
  VEHICLE_MANAGER: 'Vehicle Manager',
  DRIVER_MANAGER: 'Driver Manager',
  TRIP_MANAGER: 'Trip Manager',
  MAINTENANCE_MANAGER: 'Maintenance Manager',
  FINANCE_MANAGER: 'Finance Manager',
}

// Roles an admin can assign when provisioning users.
export const ASSIGNABLE_ROLES: UserRole[] = [
  'ADMIN',
  'VEHICLE_MANAGER',
  'DRIVER_MANAGER',
  'TRIP_MANAGER',
  'MAINTENANCE_MANAGER',
  'FINANCE_MANAGER',
]
