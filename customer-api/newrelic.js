'use strict'
const dotenv = require('dotenv');
const fs = require('fs');
const path = require('path');

const envPath = path.resolve(__dirname, '.env');
const envBuffer = fs.readFileSync(envPath);
const env = dotenv.parse(envBuffer);

exports.config = {
  app_name: env.NEW_RELIC_APM_APP_NAME,
  license_key: env.NEW_RELIC_APM_LICENSE_KEY,
  agent_enabled: env.NODE_ENV === 'production',
  logging: {
    level: 'info',
  },
  application_logging: {
    enabled: true,
    forwarding: {
      enabled: true
    },
    metrics: {
      enabled: true
    },
    local_decorating: {
      enabled: true
    }
  },
  error_collector: {
    enabled: true
  },
  transaction_tracer: {
    enabled: true,
    record_sql: 'raw',
    explain_threshold: 500,
  },
  slow_sql: {
    enabled: true,
    max_samples: 30
  },
  datastore_tracer: {
    database_name_reporting: {
      enabled: true
    },
    instance_reporting: {
      enabled: true
    }
  }
}