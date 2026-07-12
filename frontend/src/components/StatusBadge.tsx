import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { titleCase } from '@/lib/format'

const STATUS_STYLES: Record<string, string> = {
  // Vehicle
  AVAILABLE: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
  ON_TRIP: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20',
  IN_SHOP: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20',
  RETIRED: 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/20',
  // Driver
  OFF_DUTY: 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/20',
  SUSPENDED: 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/20',
  // Trip
  DRAFT: 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/20',
  DISPATCHED: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20',
  COMPLETED: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
  CANCELLED: 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/20',
  // Maintenance
  OPEN: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20',
  CLOSED: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className={cn('font-medium', STATUS_STYLES[status])}>
      {titleCase(status)}
    </Badge>
  )
}
