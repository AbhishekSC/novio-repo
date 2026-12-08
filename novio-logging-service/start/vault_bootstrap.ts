import { configManager } from '#libraries/vault/config_manager';
import newrelic from 'newrelic';

export function isVaultEnabled(): boolean {
  return String(process.env.VAULT_ENABLED || 'false').toLowerCase() === 'true';
}

export async function initializeVault(): Promise<void> {
  if (!isVaultEnabled()) {
    return;
  }
  try {
    // load config from shared config file
    await configManager.loadConfig();
    configManager.startVaultConfigWatcher();

    // cleanup on process
    process.on('SIGINT', () => configManager.stopVaultConfigWatcher());
    process.on('SIGTERM', () => configManager.stopVaultConfigWatcher());
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    newrelic.recordLogEvent({ message: `[VaultBootstrap] Failed to initialize Vault: ${message}`, level: 'ERROR' });
    newrelic.noticeError(error instanceof Error ? error : new Error(message));
    process.exit(1);
  }
}
