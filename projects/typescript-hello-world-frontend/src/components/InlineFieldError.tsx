interface InlineFieldErrorProps {
  message?: string
}

export function InlineFieldError({ message }: InlineFieldErrorProps) {
  if (!message) {
    return null
  }

  return <p className="field-error">{message}</p>
}
