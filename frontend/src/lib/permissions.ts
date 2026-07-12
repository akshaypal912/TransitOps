import type { UserRole } from '@/types'

export const ROLE_GROUPS: Record<string, UserRole[]> = {
  vehicleManagers: ['ADMIN', 'FLEET_MANAGER'],
  driverManagers: ['ADMIN', 'FLEET_MANAGER', 'SAFETY_OFFICER'],
  tripManagers: ['ADMIN', 'FLEET_MANAGER', 'DRIVER'],
  maintenanceManagers: ['ADMIN', 'FLEET_MANAGER'],
  financeManagers: ['ADMIN', 'FLEET_MANAGER', 'FINANCIAL_ANALYST'],
}

export function can(role: UserRole | undefined, group: keyof typeof ROLE_GROUPS): boolean {
  if (!role) return false
  return ROLE_GROUPS[group].includes(role)
}

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Admin',
  FLEET_MANAGER: 'Fleet Manager',
  DRIVER: 'Driver',
  SAFETY_OFFICER: 'Safety Officer',
  FINANCIAL_ANALYST: 'Financial Analyst',
}
