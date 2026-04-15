import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

interface JsonPreviewProps {
  title: string
  value?: string
  emptyMessage?: string
  framed?: boolean
}

function formatJsonPreview(value: string): string {
  try {
    return JSON.stringify(JSON.parse(value), null, 2)
  } catch {
    return value
  }
}

function JsonPreviewContent({ value }: { value: string }) {
  return (
    <div className="max-h-[70vh] max-w-full overflow-auto rounded-xl border bg-muted/40 shadow-inner">
      <pre
        className="m-0 min-w-0 whitespace-pre-wrap break-words p-4 font-mono text-xs leading-relaxed text-foreground"
        data-testid="compiled-dsl-preview"
      >
        {value}
      </pre>
    </div>
  )
}

export function JsonPreview({ title, value, emptyMessage = 'Nothing compiled yet.', framed = true }: JsonPreviewProps) {
  const displayValue = value ? formatJsonPreview(value) : emptyMessage

  if (!framed) {
    return <JsonPreviewContent value={displayValue} />
  }

  return (
    <Card className="h-full min-w-0 max-w-full overflow-hidden bg-card/90 shadow-sm">
      <CardHeader>
        <CardDescription>Compiled output</CardDescription>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="min-w-0">
        <JsonPreviewContent value={displayValue} />
      </CardContent>
    </Card>
  )
}
