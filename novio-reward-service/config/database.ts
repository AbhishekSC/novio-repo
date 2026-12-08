import env from '#start/env';
import { defineConfig } from '@adonisjs/lucid';
import CommonHelper from '#helpers/common';

const dbConfig = defineConfig({
  connection: 'postgres',
  connections: {
    postgres: {
      client: 'pg',
      connection: {
        host: env.get('DB_HOST'),
        port: env.get('DB_PORT'),
        user: env.get('DB_USER'),
        password: env.get('DB_PASSWORD').release(),
        database: env.get('DB_DATABASE'),
      },
      migrations: {
        naturalSort: true,
        paths: ['database/migrations'],
        tableName: 'adonis_schema',
        disableTransactions: false,
        disableRollbacksInProduction: true,
      },
      schemaGeneration: {
        enabled: true,
        outputPath: 'database/schema.ts',
        rulesPaths: ['./database/schema_rules.ts'],
        // Coin-ledger tables are hand-written models (matching novio-upi-service's real
        // convention) so the tbl_ prefix doesn't leak into an auto-generated class name.
        excludeTables: [
          'tbl_rewards_summary',
          'tbl_rewards_transactions',
          'tbl_rewards_transaction_breakups',
          'tbl_rewards_sub_transactions',
          'tbl_earned_rewards_queue_logs',
          'tbl_rewards_transaction_reprocess_queue_logs',
          'tbl_customer_card_tier_cache',
          'tbl_voucher_masters',
          'tbl_voucher_master_v2',
          'tbl_customer_rewards',
          'tbl_rewards_assignment_queue_logs',
          'tbl_customer_rewards_request_response_logs',
        ],
      },
      debug: !CommonHelper.isProduction(),
    },
    postgres_read: {
      client: 'pg',
      connection: {
        host: env.get('READ_DB_HOST'),
        port: env.get('READ_DB_PORT'),
        user: env.get('READ_DB_USER'),
        password: env.get('READ_DB_PASSWORD').release(),
        database: env.get('READ_DB_DATABASE'),
      },
      migrations: {
        naturalSort: true,
        paths: ['database/migrations'],
        tableName: 'adonis_schema',
        disableTransactions: false,
        disableRollbacksInProduction: true,
      },
      schemaGeneration: {
        enabled: true,
        outputPath: 'database/schema.ts',
        rulesPaths: ['./database/schema_rules.ts'],
      },
      debug: !CommonHelper.isProduction(),
    },
  },
});

export default dbConfig;
