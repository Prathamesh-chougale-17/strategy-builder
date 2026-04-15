import { expect, test } from '@playwright/test'

const owner = {
  id: 'owner-1',
  walletAddress: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ',
  displayName: 'Ops wallet',
  createdAt: '2026-04-15T10:00:00.000Z',
}

function createStrategyDetail(overrides: Record<string, unknown> = {}) {
  return {
    id: 'strategy-1',
    ownerId: owner.id,
    owner,
    status: 'active',
    name: 'ALGO hedge',
    description: 'Protect ALGO downside.',
    sourceAssetId: 'algo',
    currentVersionId: 'version-1',
    currentVersionNumber: 1,
    currentDslVersion: '1.0.0',
    strategyHash: 'hash-1',
    createdAt: '2026-04-15T10:00:00.000Z',
    updatedAt: '2026-04-15T10:00:00.000Z',
    definition: {
      version: '1.0.0',
      name: 'ALGO hedge',
      description: 'Protect ALGO downside.',
      sourceAssetId: 'algo',
      trigger: {
        kind: 'metric_threshold',
        metricId: 'price',
        operator: 'lt',
        threshold: '0.18',
      },
      branches: {
        ifTrue: {
          type: 'swap',
          protocolId: 'tinyman',
          targetAssetId: 'usdc',
        },
        ifFalse: {
          type: 'lend',
          protocolId: 'folks-finance',
          targetAssetId: 'algo',
        },
      },
      guardrails: {
        maxSlippageBps: 100,
        cooldownSeconds: 3600,
        minBalance: '10',
        maxPositionSize: '1000',
      },
    },
    versions: [
      {
        id: 'version-1',
        versionNumber: 1,
        dslVersion: '1.0.0',
        strategyHash: 'hash-1',
        createdAt: '2026-04-15T10:00:00.000Z',
      },
    ],
    ...overrides,
  }
}

function createProposal(overrides: Record<string, unknown> = {}) {
  return {
    id: 'proposal-1',
    strategyId: 'strategy-1',
    strategyVersionId: 'version-1',
    strategyVersion: '1.0.0',
    strategyHash: 'hash-1',
    branchTaken: 'ifTrue',
    status: 'pending',
    proposedAt: '2026-04-15T10:10:00.000Z',
    expiresAt: '2026-04-15T10:20:00.000Z',
    reason: 'Price threshold breached',
    idempotencyKey: 'proposal-key-1',
    triggerSnapshot: {
      metricId: 'price',
      operator: 'lt',
      threshold: '0.18',
      observedValue: '0.17',
      observedAt: '2026-04-15T10:10:00.000Z',
    },
    intendedActions: [
      {
        type: 'swap',
        protocolId: 'tinyman',
        targetAssetId: 'usdc',
      },
    ],
    guardrails: {
      maxSlippageBps: 100,
      cooldownSeconds: 3600,
      minBalance: '10',
      maxPositionSize: '1000',
    },
    preflight: {
      evaluatedAt: '2026-04-15T10:10:00.000Z',
      protocolState: {
        protocolId: 'tinyman',
        status: 'ready',
        checkedAt: '2026-04-15T10:10:00.000Z',
        detail: 'Tinyman ready',
      },
      quote: {
        protocolId: 'tinyman',
        sourceAssetId: 'algo',
        targetAssetId: 'usdc',
        quotedAt: '2026-04-15T10:10:00.000Z',
      },
      checks: [
        {
          code: 'protocol_state',
          status: 'pass',
          message: 'Protocol ready',
        },
      ],
    },
    attemptCount: 0,
    attempts: [],
    ...overrides,
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.__APP_E2E_WALLET__ = {
      activeAddress: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ',
      providerName: 'E2E Wallet',
    }
  })
})

test('create strategy flow persists the compiled builder payload', async ({ page }) => {
  let createdRequest: unknown

  await page.route('**/api/strategies**', async (route) => {
    if (route.request().method() === 'POST') {
      createdRequest = route.request().postDataJSON()
      await route.fulfill({
        json: createStrategyDetail({
          name: 'ALGO rescue plan',
          definition: {
            ...createStrategyDetail().definition,
            name: 'ALGO rescue plan',
          },
        }),
      })
      return
    }

    if (route.request().url().includes('/api/strategies/strategy-1')) {
      await route.fulfill({
        json: createStrategyDetail({
          name: 'ALGO rescue plan',
          definition: {
            ...createStrategyDetail().definition,
            name: 'ALGO rescue plan',
          },
        }),
      })
      return
    }

    await route.fulfill({ json: [] })
  })

  await page.goto('/strategies/new')
  await page.getByTestId('strategy-name-input').fill('ALGO rescue plan')
  await page.getByTestId('save-strategy-button').click()

  await expect(page).toHaveURL(/\/strategies\/strategy-1$/)
  await expect(page.getByRole('heading', { name: 'ALGO rescue plan' })).toBeVisible()
  await expect
    .poll(() => createdRequest)
    .toMatchObject({
      walletAddress: owner.walletAddress,
      definition: {
        version: '1.0.0',
        name: 'ALGO rescue plan',
      },
    })
})

test('edit strategy flow updates the strategy definition', async ({ page }) => {
  let updatedRequest: unknown

  await page.route('**/api/strategies/strategy-1', async (route) => {
    if (route.request().method() === 'PUT') {
      updatedRequest = route.request().postDataJSON()
      await route.fulfill({
        json: createStrategyDetail({
          name: 'ALGO hedge revised',
          definition: {
            ...createStrategyDetail().definition,
            name: 'ALGO hedge revised',
          },
        }),
      })
      return
    }

    await route.fulfill({ json: createStrategyDetail() })
  })

  await page.goto('/strategies/strategy-1/edit')
  await page.getByTestId('strategy-name-input').fill('ALGO hedge revised')
  await page.getByTestId('save-strategy-button').click()

  await expect(page).toHaveURL(/\/strategies\/strategy-1$/)
  await expect(page.getByRole('heading', { name: 'ALGO hedge revised' })).toBeVisible()
  await expect
    .poll(() => updatedRequest)
    .toMatchObject({
      walletAddress: owner.walletAddress,
      definition: {
        name: 'ALGO hedge revised',
      },
    })
})

test('compiled DSL preview updates on the create page', async ({ page }) => {
  await page.route('**/api/strategies', async (route) => {
    await route.fulfill({ json: [] })
  })

  await page.goto('/strategies/new')
  await page.getByTestId('strategy-name-input').fill('ALGO floor watch')

  await expect(page.getByTestId('compiled-dsl-preview')).toContainText('"name": "ALGO floor watch"')
  await expect(page.getByTestId('compiled-dsl-preview')).toContainText('"version": "1.0.0"')
})

test('execution proposal list renders keeper-created proposals', async ({ page }) => {
  await page.route('**/api/execution-proposals', async (route) => {
    await route.fulfill({
      json: [createProposal()],
    })
  })

  await page.goto('/execution-proposals')

  await expect(page.getByText('Price threshold breached')).toBeVisible()
  await expect(page.getByRole('link', { name: /Price threshold breached/i })).toContainText('Pending')
})

test('execution proposal approval flow prepares, signs, and records the result', async ({ page }) => {
  let submittedRequest: unknown
  const proposal = createProposal()
  const prepared = {
    auditTrail: [
      {
        actor: 'api',
        message: 'Prepared adapter intent and typed client contract call for wallet review',
        occurredAt: '2026-04-15T10:11:00.000Z',
        status: 'prepared',
      },
      {
        actor: 'api',
        message: 'Execution proposal is awaiting explicit user wallet signature',
        occurredAt: '2026-04-15T10:11:00.000Z',
        status: 'awaiting_user_signature',
      },
    ],
    attempt: {
      id: 'attempt-1',
      status: 'awaiting_user_signature',
    },
    contractCall: {
      args: {
        name: 'proposal:proposal-1:attempt:attempt-1',
      },
      contractName: 'HelloWorld',
      method: 'hello',
      network: 'localnet',
      typedClient: 'HelloWorldClient',
    },
    expiresAt: proposal.expiresAt,
    idempotencyKey: 'ui:proposal-1:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ',
    preparedAt: '2026-04-15T10:11:00.000Z',
    preflight: proposal.preflight,
    proposalId: proposal.id,
    protocolIntent: {
      actionType: 'swap',
      createdAt: '2026-04-15T10:11:00.000Z',
      guardrails: proposal.guardrails,
      protocolId: 'tinyman',
      sourceAssetId: 'algo',
      steps: [
        {
          description: 'Mock swap operation routed through tinyman',
          kind: 'protocol_operation',
        },
      ],
      summary: 'Mock swap intent for algo',
      targetAssetId: 'usdc',
    },
    status: 'awaiting_user_signature',
  }

  await page.route('**/api/execution-proposals/proposal-1**', async (route) => {
    const request = route.request()
    if (request.url().endsWith('/api/execution-proposals/proposal-1/prepare')) {
      await route.fulfill({ json: prepared })
      return
    }

    if (request.url().endsWith('/api/execution-proposals/proposal-1/submit')) {
      submittedRequest = request.postDataJSON()
      await route.fulfill({
        json: createProposal({
          status: 'confirmed',
          attemptCount: 1,
          attempts: [
            {
              completedAt: '2026-04-15T10:12:00.000Z',
              confirmationRound: 1,
              id: 'attempt-1',
              idempotencyKey: prepared.idempotencyKey,
              proposalId: proposal.id,
              requestedAt: '2026-04-15T10:11:00.000Z',
              status: 'confirmed',
              submittedAt: '2026-04-15T10:12:00.000Z',
              transactionIds: ['E2E-attempt-1'],
            },
          ],
        }),
      })
      return
    }

    await route.fulfill({ json: proposal })
  })

  await page.goto('/execution-proposals/proposal-1')
  await page.getByTestId('approve-proposal-button').click()

  await expect(page.getByTestId('prepared-execution-summary')).toContainText('HelloWorldClient')
  await expect(page.getByTestId('proposal-approval-success')).toBeVisible()
  await expect.poll(() => submittedRequest).toMatchObject({
    attemptId: 'attempt-1',
    transactionIds: ['E2E-attempt-1'],
  })
})
