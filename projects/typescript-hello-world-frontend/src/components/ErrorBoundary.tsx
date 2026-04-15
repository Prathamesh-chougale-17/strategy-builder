import React, { ReactNode } from 'react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error }
  }

  render(): ReactNode {
    if (this.state.hasError) {
      const message = this.state.error?.message.includes('Attempt to get default algod configuration')
        ? 'Please create a frontend .env file from .env.template and fill in the Algod, Indexer, and wallet network values.'
        : this.state.error?.message

      return (
        <main className="grid min-h-screen place-items-center bg-background p-6">
          <Card className="max-w-2xl shadow-xl">
            <CardHeader>
              <CardTitle>Frontend configuration needs attention</CardTitle>
            </CardHeader>
            <CardContent>
              <Alert variant="destructive">
                <AlertTitle>Application error</AlertTitle>
                <AlertDescription>{message}</AlertDescription>
              </Alert>
            </CardContent>
          </Card>
        </main>
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary
