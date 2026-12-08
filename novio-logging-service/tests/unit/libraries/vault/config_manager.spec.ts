import { test } from '@japa/runner';
import { mkdir, readFile, rm, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { configManager } from '#libraries/vault/config_manager';

const CONFIG_FILE = resolve(process.cwd(), 'generated/config.json');
const CONFIG_DIR = dirname(CONFIG_FILE);

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

test.group('ConfigManager', (group) => {
  let originalContent: string | null = null;

  group.setup(async () => {
    await mkdir(CONFIG_DIR, { recursive: true });
    try {
      originalContent = await readFile(CONFIG_FILE, 'utf8');
    } catch {
      originalContent = null;
    }
  });

  group.teardown(async () => {
    configManager.stopVaultConfigWatcher();
    if (originalContent === null) {
      await rm(CONFIG_FILE, { force: true });
    } else {
      await writeFile(CONFIG_FILE, originalContent);
    }
  });

  group.each.teardown(() => {
    configManager.stopVaultConfigWatcher();
  });

  test('no config file at all falls back to defaults', async ({ assert }) => {
    await rm(CONFIG_FILE, { force: true });

    const result = await configManager.loadConfig();

    assert.isFalse(result);
    assert.equal(configManager.get('LOG_LEVEL'), 'info');
    assert.isUndefined(configManager.get('CONFIG_DATA'));
  });

  test('empty file ("") is treated as invalid, not silently skipped', async ({ assert }) => {
    await writeFile(CONFIG_FILE, '');

    const result = await configManager.loadConfig();

    assert.isFalse(result);
    assert.isUndefined(configManager.get('CONFIG_DATA'));
  });

  test('"{}" (Vault Agent pre-create before writing secrets) is rejected', async ({ assert }) => {
    await writeFile(CONFIG_FILE, '{}');

    const result = await configManager.loadConfig();

    assert.isFalse(result);
    assert.equal(configManager.get('LOG_LEVEL'), 'info');
  });

  test('invalid JSON content is caught and rejected', async ({ assert }) => {
    await writeFile(CONFIG_FILE, '{ this is not json ');

    const result = await configManager.loadConfig();

    assert.isFalse(result);
  });

  test('valid config loads successfully and overrides defaults', async ({ assert }) => {
    await writeFile(CONFIG_FILE, JSON.stringify({ LOG_LEVEL: 'debug', CONFIG_DATA: 'v1', RETRY_COUNT: 5 }));

    const result = await configManager.loadConfig();

    assert.isTrue(result);
    assert.equal(configManager.get('LOG_LEVEL'), 'debug');
    assert.equal(configManager.get('CONFIG_DATA'), 'v1');
    assert.equal(configManager.get('RETRY_COUNT'), 5);
  });

  test('re-calling loadConfig with unchanged content short-circuits', async ({ assert }) => {
    await writeFile(CONFIG_FILE, JSON.stringify({ LOG_LEVEL: 'debug', CONFIG_DATA: 'v1' }));
    await configManager.loadConfig();
    const before = configManager.get('CONFIG_DATA');

    const result = await configManager.loadConfig();

    assert.isTrue(result);
    assert.equal(configManager.get('CONFIG_DATA'), before);
  }).timeout(4000);

  test('watcher detects a live file rewrite via debounced reload', async ({ assert }) => {
    await writeFile(CONFIG_FILE, JSON.stringify({ LOG_LEVEL: 'info', CONFIG_DATA: 'v1' }));
    await configManager.loadConfig();

    configManager.startVaultConfigWatcher();
    await sleep(200);
    await writeFile(CONFIG_FILE, JSON.stringify({ LOG_LEVEL: 'warn', CONFIG_DATA: 'v2' }));
    await sleep(800);

    assert.equal(configManager.get('LOG_LEVEL'), 'warn');
    assert.equal(configManager.get('CONFIG_DATA'), 'v2');
  }).timeout(5000);

  test('config file deleted mid-flight keeps last-known-good value', async ({ assert }) => {
    await writeFile(CONFIG_FILE, JSON.stringify({ LOG_LEVEL: 'warn', CONFIG_DATA: 'v2' }));
    await configManager.loadConfig();
    const before = configManager.get('LOG_LEVEL');

    configManager.startVaultConfigWatcher();
    await unlink(CONFIG_FILE);
    await sleep(800);

    assert.equal(configManager.get('LOG_LEVEL'), before);
  }).timeout(5000);

  test('config file reappearing after deletion is picked up', async ({ assert }) => {
    configManager.startVaultConfigWatcher();
    await sleep(200);
    await writeFile(CONFIG_FILE, JSON.stringify({ LOG_LEVEL: 'error', CONFIG_DATA: 'v3' }));
    await sleep(800);

    assert.equal(configManager.get('LOG_LEVEL'), 'error');
  }).timeout(5000);

  test('watched directory removal triggers watcher error + retry recovery', async ({ assert }) => {
    await writeFile(CONFIG_FILE, JSON.stringify({ LOG_LEVEL: 'info', CONFIG_DATA: 'v3' }));
    await configManager.loadConfig();
    configManager.startVaultConfigWatcher();
    await sleep(200);

    await rm(CONFIG_DIR, { recursive: true, force: true });
    await sleep(500);
    await mkdir(CONFIG_DIR, { recursive: true });
    // give the watcher's retry loop time to reattach to the recreated directory
    // BEFORE writing, otherwise the write can race ahead of the watcher and get missed
    await sleep(2000);
    await writeFile(CONFIG_FILE, JSON.stringify({ LOG_LEVEL: 'silly', CONFIG_DATA: 'v4' }));
    await sleep(800);

    assert.equal(configManager.get('LOG_LEVEL'), 'silly');
  }).timeout(10000);

  test('stopVaultConfigWatcher stops further reloads', async ({ assert }) => {
    await writeFile(CONFIG_FILE, JSON.stringify({ LOG_LEVEL: 'info', CONFIG_DATA: 'v-before-stop' }));
    await configManager.loadConfig();
    configManager.startVaultConfigWatcher();
    await sleep(200);

    configManager.stopVaultConfigWatcher();
    const before = configManager.get('CONFIG_DATA');

    await writeFile(CONFIG_FILE, JSON.stringify({ LOG_LEVEL: 'info', CONFIG_DATA: 'v-should-not-load' }));
    await sleep(800);

    assert.equal(configManager.get('CONFIG_DATA'), before);
  }).timeout(5000);
});
