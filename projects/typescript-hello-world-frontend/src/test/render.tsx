import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, type RenderOptions } from '@testing-library/react'
import { SnackbarProvider } from 'notistack'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { ReactElement, ReactNode } from 'react'

import { ShellActionsContext } from '../components/AppShell'

interface RenderWithProvidersOptions extends Omit<RenderOptions, 'wrapper'> {
  queryClient?: QueryClient
  route?: string
  path?: string
  shellActions?: {
    openWalletModal: () => void
  }
}

export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
      mutations: {
        retry: false,
      },
    },
  })
}

export function renderWithProviders(ui: ReactElement, options: RenderWithProvidersOptions = {}) {
  const queryClient = options.queryClient ?? createTestQueryClient()
  const shellActions = options.shellActions ?? { openWalletModal: () => undefined }

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <SnackbarProvider maxSnack={3}>
        <QueryClientProvider client={queryClient}>
          <ShellActionsContext.Provider value={shellActions}>
            <MemoryRouter initialEntries={[options.route ?? '/']}>
              {options.path ? (
                <Routes>
                  <Route element={children} path={options.path} />
                </Routes>
              ) : (
                children
              )}
            </MemoryRouter>
          </ShellActionsContext.Provider>
        </QueryClientProvider>
      </SnackbarProvider>
    )
  }

  return {
    queryClient,
    ...render(ui, { wrapper: Wrapper, ...options }),
  }
}
