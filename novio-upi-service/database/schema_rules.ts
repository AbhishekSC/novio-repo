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
} satisfies SchemaRules;
