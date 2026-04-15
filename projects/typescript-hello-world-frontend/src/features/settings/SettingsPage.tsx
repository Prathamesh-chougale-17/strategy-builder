import { supportedAssets, supportedProtocols, type SupportedProtocolId } from '@strategy-builder/shared-domain'

import { APP_SPEC } from '../../contracts/HelloWorld'
import {
  getProtocolAdapterEnvironmentConfig,
  type ProtocolAdapterNetwork,
} from '@strategy-builder/protocol-adapters/protocol-config'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

import { PageHeader } from '../../components/PageHeader'

function getCurrentProtocolNetwork(): ProtocolAdapterNetwork {
  const network = import.meta.env.VITE_ALGOD_NETWORK
  return network === 'mainnet' || network === 'testnet' ? network : 'localnet'
}

export function SettingsPage() {
  const network = getCurrentProtocolNetwork()
  const protocolConfigs = supportedProtocols.map((protocol) =>
    getProtocolAdapterEnvironmentConfig(protocol.id as SupportedProtocolId, network),
  )

  return (
    <section className="grid gap-6">
      <PageHeader
        description="This page makes the active MVP surface explicit: supported assets, allowed protocols, adapter config, and the generated AlgoKit typed client."
        eyebrow="Settings"
        title="Supported protocols and runtime transparency"
      />

      <Tabs defaultValue="protocols" className="grid gap-4">
        <TabsList>
          <TabsTrigger value="protocols">Protocols</TabsTrigger>
          <TabsTrigger value="assets">Assets</TabsTrigger>
          <TabsTrigger value="runtime">Runtime</TabsTrigger>
        </TabsList>

        <TabsContent value="protocols">
          <Card>
            <CardHeader>
              <CardDescription>Supported protocols</CardDescription>
              <CardTitle>MVP adapter scope</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-hidden rounded-xl border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Protocol</TableHead>
                      <TableHead>Network</TableHead>
                      <TableHead>Actions</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {protocolConfigs.map((config) => (
                      <TableRow key={config.protocolId}>
                        <TableCell className="font-medium">{config.protocolId}</TableCell>
                        <TableCell>{config.network}</TableCell>
                        <TableCell>
                          {supportedProtocols.find((protocol) => protocol.id === config.protocolId)?.supportedActionTypes.join(', ')}
                        </TableCell>
                        <TableCell>
                          <Badge variant={config.features.enabled ? 'default' : 'outline'}>
                            {config.features.enabled ? 'Enabled' : 'Disabled'}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="assets">
          <Card>
            <CardHeader>
              <CardDescription>Supported assets</CardDescription>
              <CardTitle>Catalog constraints</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-hidden rounded-xl border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Symbol</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Kind</TableHead>
                      <TableHead>Decimals</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {supportedAssets.map((asset) => (
                      <TableRow key={asset.id}>
                        <TableCell className="font-medium">{asset.symbol}</TableCell>
                        <TableCell>{asset.displayName}</TableCell>
                        <TableCell>{asset.kind}</TableCell>
                        <TableCell>{asset.decimals}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="runtime">
          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardDescription>Adapter environment</CardDescription>
                <CardTitle>Centralized config</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                {protocolConfigs.map((config) => (
                  <Card className="bg-muted/25" key={`${config.protocolId}-${config.network}`}>
                    <CardContent className="grid gap-2 pt-6">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong>{config.protocolId}</strong>
                        <Badge variant="secondary">{config.network}</Badge>
                      </div>
                      <p className="break-all text-sm text-muted-foreground">Asset IDs: {JSON.stringify(config.assetIds)}</p>
                      <p className="break-all text-sm text-muted-foreground">App IDs: {JSON.stringify(config.appIds)}</p>
                    </CardContent>
                  </Card>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription>Typed client linkage</CardDescription>
                <CardTitle>Official AlgoKit generated client</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                <RuntimeTile label="Contract name" value={APP_SPEC.name} />
                <RuntimeTile label="Methods" value={APP_SPEC.methods.length} />
                <RuntimeTile label="Networks linked" value={Object.keys(APP_SPEC.networks ?? {}).length} />
                <RuntimeTile label="API base URL" value={import.meta.env.VITE_API_BASE_URL} />
                <Card className="border-primary/20 bg-primary/5">
                  <CardContent className="pt-6 text-sm text-muted-foreground">
                    The generated typed client is preserved from the official template. A controller contract state view
                    can plug into this surface later without replacing the frontend foundation.
                  </CardContent>
                </Card>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </section>
  )
}

function RuntimeTile({ label, value }: { label: string; value: string | number }) {
  return (
    <Card className="bg-muted/25">
      <CardContent className="grid gap-2 pt-6">
        <span className="text-xs font-medium uppercase tracking-[0.22em] text-muted-foreground">{label}</span>
        <strong className="break-words text-base font-semibold">{value}</strong>
      </CardContent>
    </Card>
  )
}
