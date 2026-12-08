import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const CONFIG_FILE = resolve(process.cwd(), 'generated/config.json');
const VAULT_ADDR = process.env.VAULT_ADDR ?? 'http://127.0.0.1:8200';
const AGENT_ADDR = process.env.VAULT_AGENT_ADDR ?? 'http://127.0.0.1:8007';
const VAULT_TOKEN = process.env.VAULT_TOKEN;
const SECRET_PATH =
  process.env.VAULT_SECRET_METADATA_PATH ?? 'secret/metadata/dev/logging-service';

const fetchJson = async <T>(url: string, headers?: Record<string, string>): Promise<T> => {
  const response = await fetch(url, { headers });

  if (!response.ok) {
    throw new Error(`${url} failed: ${response.status}`);
  }

  return response.json() as Promise<T>;
};

async function getVaultVersion(): Promise<number | null> {
  const response = await fetch(`${VAULT_ADDR}/v1/${SECRET_PATH}`, {
    headers: { 'X-Vault-Token': VAULT_TOKEN! },
  });

  // secret doesn't exist (deleted, never created, or Vault storage wiped/restarted)
  if (response.status === 404) return null;

  if (!response.ok) {
    throw new Error(`${VAULT_ADDR}/v1/${SECRET_PATH} failed: ${response.status}`);
  }

  const body = (await response.json()) as { data: { current_version: number } };
  return body.data.current_version;
}

async function getLocalVersion(): Promise<number | null> {
  try {
    const { __VAULT_VERSION } = JSON.parse(await readFile(CONFIG_FILE, 'utf8'));
    const version = Number(__VAULT_VERSION);
    return Number.isNaN(version) ? null : version;
  } catch {
    return null;
  }
}

async function getAgentStatus(): Promise<boolean | null> {
  try {
    const response = await fetch(
      `${AGENT_ADDR}/agent/v1/metrics?format=prometheus`,
      { signal: AbortSignal.timeout(3000) },
    );

    if (!response.ok) return null;

    return /^vault_agent_authenticated\s+1$/m.test(await response.text());
  } catch {
    return null;
  }
}

async function main() {
  if (!VAULT_TOKEN) throw new Error('VAULT_TOKEN is required');

  const [localVersion, vaultVersion, health, agent] = await Promise.all([
    getLocalVersion(),
    getVaultVersion(),

    fetchJson<{ initialized: boolean; sealed: boolean }>(
      `${VAULT_ADDR}/v1/sys/health`,
    ),

    getAgentStatus(),
  ]);

  let hasProblem = false;

  const healthLabel = !health.initialized || health.sealed ? 'FAIL' : 'HEALTH OK';
  if (healthLabel === 'FAIL') hasProblem = true;

  const agentLabel = agent === true ? 'authenticated' : agent === null ? 'unreachable' : 'NOT authenticated';
  if (agent !== true) hasProblem = true;

  const localLabel = localVersion === null ? 'missing/invalid' : String(localVersion);
  if (localVersion === null) hasProblem = true;

  const vaultLabel = vaultVersion === null ? 'SECRET NOT FOUND' : String(vaultVersion);
  if (vaultVersion === null) hasProblem = true;

  const versionLabel =
    vaultVersion === null
      ? 'unknown — vault secret missing'
      : localVersion === null
        ? 'unknown'
        : localVersion === vaultVersion
          ? 'matched'
          : `stale (behind by ${vaultVersion - localVersion})`;
  if (vaultVersion !== null && localVersion !== null && localVersion !== vaultVersion) hasProblem = true;

  console.log(`Vault server:       ${healthLabel}`);
  console.log(`Vault version:      ${vaultLabel}`);
  console.log(`Vault Agent:        ${agentLabel}`);
  console.log(`Local config:       ${localLabel}`);
  console.log(`version:            ${versionLabel}`);

  process.exitCode = hasProblem ? 1 : 0;
}

main().catch((error) => {
  console.error('Vault config check ERROR:', error);
  process.exitCode = 3;
});