import type { UserRole } from '@transitops/database'

// Role groups used for RBAC across routes. Reads are generally open to any
// authenticated user; writes are restricted to the manager responsible for that
// domain. ADMIN is a superset with access to every domain plus user management.
export const ROLE_GROUPS = {
  vehicleManagers: ['ADMIN', 'VEHICLE_MANAGER'] as UserRole[],
  driverManagers: ['ADMIN', 'DRIVER_MANAGER'] as UserRole[],
  tripManagers: ['ADMIN', 'TRIP_MANAGER'] as UserRole[],
  maintenanceManagers: ['ADMIN', 'MAINTENANCE_MANAGER'] as UserRole[],
  financeManagers: ['ADMIN', 'FINANCE_MANAGER'] as UserRole[],
  admins: ['ADMIN'] as UserRole[],
}
