import { Link, type LinkProps } from 'react-router-dom'

import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type ActionLinkProps = LinkProps & {
  size?: 'default' | 'sm' | 'lg'
  variant?: 'default' | 'outline' | 'secondary' | 'ghost' | 'destructive' | 'link'
}

export function ActionLink({ className, size = 'default', variant = 'default', ...props }: ActionLinkProps) {
  return <Link className={cn(buttonVariants({ size, variant }), className)} {...props} />
}
