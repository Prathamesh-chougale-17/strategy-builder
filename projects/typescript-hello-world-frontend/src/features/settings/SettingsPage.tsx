import { APP_SPEC } from '../../contracts/HelloWorld'
import { supportedAssets, supportedProtocols, type SupportedProtocolId } from '@strategy-builder/shared-domain'
import {
  getProtocolAdapterEnvironmentConfig,
  type ProtocolAdapterNetwork,
} from '@strategy-builder/protocol-adapters/protocol-config'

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
    <section className="page-section">
      <div className="page-header">
        <p className="eyebrow">Settings</p>
        <h1>Supported protocols and runtime transparency</h1>
        <p className="page-copy">
          This page makes the active MVP surface explicit: supported assets, allowed protocols, adapter network config,
          and the official typed client that ships with the generated AlgoKit frontend.
        </p>
      </div>

      <div className="detail-grid">
        <section className="panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Supported protocols</p>
              <h3>MVP adapter scope</h3>
            </div>
          </div>
          <div className="stack-list">
            {protocolConfigs.map((config) => (
              <article className="stack-card" key={config.protocolId}>
                <div>
                  <h4>{config.protocolId}</h4>
                  <p>Network: {config.network}</p>
                </div>
                <div className="stack-meta">
                  <span>{supportedProtocols.find((protocol) => protocol.id === config.protocolId)?.supportedActionTypes.join(', ')}</span>
                  <span>{config.features.enabled ? 'Enabled' : 'Disabled'}</span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Supported assets</p>
              <h3>Catalog constraints</h3>
            </div>
          </div>
          <div className="stack-list">
            {supportedAssets.map((asset) => (
              <article className="stack-card" key={asset.id}>
                <div>
                  <h4>{asset.symbol}</h4>
                  <p>{asset.displayName}</p>
                </div>
                <div className="stack-meta">
                  <span>{asset.kind}</span>
                  <span>{asset.decimals} decimals</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      <div className="detail-grid">
        <section className="panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Adapter environment</p>
              <h3>Centralized config</h3>
            </div>
          </div>
          <div className="stack-list">
            {protocolConfigs.map((config) => (
              <article className="stack-card" key={`${config.protocolId}-${config.network}`}>
                <div>
                  <h4>{config.protocolId}</h4>
                  <p>Asset IDs: {JSON.stringify(config.assetIds)}</p>
                </div>
                <div className="stack-meta">
                  <span>App IDs: {JSON.stringify(config.appIds)}</span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Typed client linkage</p>
              <h3>Official AlgoKit generated client</h3>
            </div>
          </div>
          <div className="detail-list">
            <div>
              <span className="detail-label">Contract name</span>
              <strong>{APP_SPEC.name}</strong>
            </div>
            <div>
              <span className="detail-label">Methods</span>
              <strong>{APP_SPEC.methods.length}</strong>
            </div>
            <div>
              <span className="detail-label">Networks linked</span>
              <strong>{Object.keys(APP_SPEC.networks ?? {}).length}</strong>
            </div>
            <div>
              <span className="detail-label">API base URL</span>
              <strong>{import.meta.env.VITE_API_BASE_URL}</strong>
            </div>
          </div>
          <div className="panel-callout">
            <p>
              The generated typed client is preserved from the official template. A dedicated controller contract state
              view can plug into this surface in a later phase without replacing the frontend foundation.
            </p>
          </div>
        </section>
      </div>
    </section>
  )
}
