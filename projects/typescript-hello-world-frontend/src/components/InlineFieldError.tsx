import { FieldError } from '@/components/ui/field'

interface InlineFieldErrorProps {
  message?: string
}

export function InlineFieldError({ message }: InlineFieldErrorProps) {
  return <FieldError>{message}</FieldError>
}
