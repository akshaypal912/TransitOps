import type { UserRole } from '@transitops/database'

// Role groups used for RBAC across routes. Reads are generally open to any
// authenticated user; writes are restricted to the roles responsible for that
// domain (per the TransitOps role definitions).
export const ROLE_GROUPS = {
  vehicleManagers: ['ADMIN', 'FLEET_MANAGER'] as UserRole[],
  driverManagers: ['ADMIN', 'FLEET_MANAGER', 'SAFETY_OFFICER'] as UserRole[],
  tripManagers: ['ADMIN', 'FLEET_MANAGER', 'DRIVER'] as UserRole[],
  maintenanceManagers: ['ADMIN', 'FLEET_MANAGER'] as UserRole[],
  financeManagers: ['ADMIN', 'FLEET_MANAGER', 'FINANCIAL_ANALYST'] as UserRole[],
  admins: ['ADMIN'] as UserRole[],
}
