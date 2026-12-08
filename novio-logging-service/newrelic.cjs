'use strict'

const fs = require('node:fs')
const path = require('node:path')

/**
 * Parse a .env file using only Node built-ins (no dotenv dependency).
 * Only handles simple KEY=VALUE lines; skips comments and blank lines.
 */
function parseEnvFile(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8')
    const result = {}
    for (const line of content.split('\n')) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('//')) continue
      const eqIndex = trimmed.indexOf('=')
      if (eqIndex === -1) continue
      const key = trimmed.slice(0, eqIndex).trim()
      const val = trimmed
        .slice(eqIndex + 1)
        .trim()
        .replace(/^["']|["']$/g, '')
      result[key] = val
    }
    return result
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return {}
    }
    return {}
  }
}

const envPath = path.resolve(__dirname, '.env')
const env = parseEnvFile(envPath)
const isProduction = (process.env.NODE_ENV || env.NODE_ENV) === 'production'
exports.config = {
  app_name: env.NEW_RELIC_APM_APP_NAME,
  license_key: env.NEW_RELIC_APM_LICENSE_KEY,
  agent_enabled: isProduction,
  logging: {
    level: 'info',
  },
  application_logging: {
    enabled: true,
    forwarding: {
      enabled: true,
    },
  },
  error_collector: {
    enabled: true,
  },
  transaction_tracer: {
    enabled: true,
    record_sql: 'raw',
    explain_threshold: 500,
  },
  slow_sql: {
    enabled: true,
    max_samples: 30,
  },
  datastore_tracer: {
    database_name_reporting: {
      enabled: true,
    },
    instance_reporting: {
      enabled: true,
    },
  },
}
