import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'

interface PageHeaderProps {
  actions?: ReactNode
  eyebrow: string
  title: string
  description?: string
}

export function PageHeader({ actions, description, eyebrow, title }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
      <div className="max-w-3xl">
        <Badge variant="outline" className="mb-3 uppercase tracking-[0.22em]">
          {eyebrow}
        </Badge>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground md:text-5xl">{title}</h1>
        {description ? <p className="mt-3 max-w-2xl text-base text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}
