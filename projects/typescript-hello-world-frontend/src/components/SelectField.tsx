import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface SelectFieldOption<TValue extends string> {
  label: string
  value: TValue
}

interface SelectFieldProps<TValue extends string> {
  ariaLabel?: string
  className?: string
  id?: string
  options: SelectFieldOption<TValue>[]
  testId?: string
  value: TValue
  onChange: (value: TValue) => void
}

export function SelectField<TValue extends string>({
  ariaLabel,
  className,
  id,
  onChange,
  options,
  testId,
  value,
}: SelectFieldProps<TValue>) {
  const selectedLabel = options.find((option) => option.value === value)?.label ?? value

  return (
    <Select value={value} onValueChange={(nextValue) => onChange(nextValue as TValue)}>
      <SelectTrigger aria-label={ariaLabel} className={className ?? 'w-full'} data-testid={testId} id={id}>
        <SelectValue>{selectedLabel}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
