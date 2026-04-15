interface JsonPreviewProps {
  title: string
  value?: string
  emptyMessage?: string
}

export function JsonPreview({ title, value, emptyMessage = 'Nothing compiled yet.' }: JsonPreviewProps) {
  return (
    <section className="panel preview-panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Compiled output</p>
          <h3>{title}</h3>
        </div>
      </div>
      <pre className="json-preview" data-testid="compiled-dsl-preview">
        {value ?? emptyMessage}
      </pre>
    </section>
  )
}
