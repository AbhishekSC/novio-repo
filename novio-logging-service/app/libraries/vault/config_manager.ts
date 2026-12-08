import { watch, type FSWatcher } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';

const CONFIG_FILE = resolve(process.cwd(), 'generated/config.json');
const CONFIG_DIR = dirname(CONFIG_FILE);
const CONFIG_FILENAME = basename(CONFIG_FILE);
const WATCH_DEBOUNCE_MS = 300;

//Default value for booting the
const DEFAULT_VALUES: Record<string, unknown> = {
  LOG_LEVEL: 'info',
};

class ConfigManager {
  // in-memory obj for configs
  private currentConfig: Record<string, unknown> = {};
  // OS watcher for config file changes
  private configFileWatcher: FSWatcher | null = null;

  private lastConfigFileContent: string | undefined;
  private configReloadTimer: NodeJS.Timeout | null = null;
  private watcherRetryTimer: NodeJS.Timeout | null = null;

  // getter for config values
  get<T = unknown>(key: string): T | undefined {
    const value = this.currentConfig[key];
    if (value === undefined || value === null) {
      return DEFAULT_VALUES[key] as T | undefined;
    }
    return value as T;
  }

  // Debounce timer for FileWatcher events
  private debounceConfigReload(): void {
    if (this.configReloadTimer) {
      clearTimeout(this.configReloadTimer);
    }

    this.configReloadTimer = setTimeout(() => {
      void this.loadConfig();
    }, WATCH_DEBOUNCE_MS);
  }

  // cleanup process (stopping gracefully)
  stopVaultConfigWatcher(): void {
    if (this.configReloadTimer) {
      clearTimeout(this.configReloadTimer);
      this.configReloadTimer = null;
    }

    if (this.watcherRetryTimer) {
      clearTimeout(this.watcherRetryTimer);
      this.watcherRetryTimer = null;
    }

    if (this.configFileWatcher) {
      this.configFileWatcher.close();
      this.configFileWatcher = null;
    }
  }

  // Start watching the config file for changes
  startVaultConfigWatcher(): void {
    this.configFileWatcher = watch(CONFIG_DIR, { persistent: false }, (_eventType, filename) => {
      if (filename === CONFIG_FILENAME) {
        this.debounceConfigReload();
      }
    });

    // handle erros and retry watching after a delay
    this.configFileWatcher.on('error', (error) => {
      console.warn(`ConfigManager watcher error: ${error.message}. Retrying in 1s.`);

      this.configFileWatcher?.close();
      this.configFileWatcher = null;

      if (this.watcherRetryTimer) {
        return;
      }

      this.watcherRetryTimer = setTimeout(() => {
        this.watcherRetryTimer = null;
        this.startVaultConfigWatcher();
      }, 1_000);
    });

    console.log(`ConfigManager: watching ${CONFIG_DIR} for changes to ${CONFIG_FILENAME}`);
  }

  // Main business logic for loading and udpating the in-memory config
  async loadConfig(): Promise<boolean> {
    console.log('ConfigManager: loading..');
    //1. Read the raw config file from disk(string)- operation:1
    let configFileContent: string;
    try {
      configFileContent = await readFile(CONFIG_FILE, 'utf8');
    } catch {
      return false;
    }

    //2. comparing old to new config content- string
    if (this.lastConfigFileContent !== undefined && configFileContent === this.lastConfigFileContent) {
      return true;
    }

    //3. Parse the raw JSON config file into an object- operation:2
    let newConfig: Record<string, unknown>;
    try {
      newConfig = JSON.parse(configFileContent) as Record<string, unknown>;
      // Vault Agent creates the file before writing its contents.
      if (Object.keys(newConfig).length === 0) {
        return false;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown parse error';
      console.error(`ConfigManager parse error: ${message}`);
      return false;
    }

    //4. updating in-memeory obj config
    this.currentConfig = newConfig;
    this.lastConfigFileContent = configFileContent;
    console.log(`ConfigManager: loaded ${Object.keys(this.currentConfig).length} keys from Vault config`);

    return true;
  }
}

export const configManager = new ConfigManager();
