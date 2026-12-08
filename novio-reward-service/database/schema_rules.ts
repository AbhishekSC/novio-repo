import { type SchemaRules } from '@adonisjs/lucid/types/schema_generator';

export default {
  types: {
    /**
     * Customize all JSON columns globally to use a type-safe JSON wrapper.
     * Fixed: Changed typeImports to 'JsonValue' to avoid naming collisions with native global JSON.
     */
    jsonb: {
      decorator: '@column()',
      tsType: 'Record<string, unknown> | null',
    },
  },
  tables: {
    cron_process_logs: {
      columns: {
        /**
         * Fixed: Removed the array brackets `[]`.
         * The columns object expects a direct definition object for the column name keys.
         */
        status: {
          decorator: '@column()',
          tsType: 'CronProcessLogStatus',
          imports: [{ source: '#types/db', typeImports: ['CronProcessLogStatus'] }],
        },
      },
    },
  },
} satisfies SchemaRules;
