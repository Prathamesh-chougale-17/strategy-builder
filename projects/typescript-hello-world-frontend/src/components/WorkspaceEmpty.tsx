import type { ReactNode } from 'react'

import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'

interface WorkspaceEmptyProps {
  action?: ReactNode
  description: string
  testId?: string
  title: string
}

export function WorkspaceEmpty({ action, description, testId, title }: WorkspaceEmptyProps) {
  return (
    <Empty className="border border-dashed bg-muted/20" data-testid={testId}>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <span aria-hidden>•</span>
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {action ? <EmptyContent>{action}</EmptyContent> : null}
    </Empty>
  )
}
