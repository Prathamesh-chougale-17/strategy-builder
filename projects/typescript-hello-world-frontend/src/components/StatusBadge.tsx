import { Badge } from '@/components/ui/badge'
import { formatStatusLabel } from '@/lib/format'

function getStatusVariant(status: string): 'default' | 'destructive' | 'outline' | 'secondary' {
  if (['active', 'confirmed', 'pass', 'ready'].includes(status)) {
    return 'default'
  }

  if (['cancelled', 'fail', 'failed', 'invalid', 'paused', 'rejected'].includes(status)) {
    return 'destructive'
  }

  if (['draft', 'not_applicable'].includes(status)) {
    return 'outline'
  }

  return 'secondary'
}

interface StatusBadgeProps {
  status: string
}

export function StatusBadge({ status }: StatusBadgeProps) {
  return <Badge variant={getStatusVariant(status)}>{formatStatusLabel(status)}</Badge>
}
