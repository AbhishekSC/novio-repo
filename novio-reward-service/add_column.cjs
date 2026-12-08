const fs = require('fs');
let code = fs.readFileSync('app/models/rewards_transaction.ts', 'utf8');

// replace @hasOne with @belongsTo
code = code.replace(/import \{ BaseModel, column, hasOne \} from '@adonisjs\/lucid\/orm';/, "import { BaseModel, column, belongsTo } from '@adonisjs/lucid/orm';\nimport type { BelongsTo } from '@adonisjs/lucid/types/relations';");

code = code.replace(/@hasOne\(\(\) => BookingTransaction, \{ foreignKey: 'rewardsTransactionId' \}\)\n  declare bookingTransaction: HasOne<typeof BookingTransaction>;/, "@belongsTo(() => BookingTransaction, { foreignKey: 'bookingTransactionId' })\n  declare bookingTransaction: BelongsTo<typeof BookingTransaction>;");

// Add bookingTransactionId column
code = code.replace(/declare updated_at: DateTime \| null;/, "declare updated_at: DateTime | null;\n\n  @column()\n  declare bookingTransactionId: number | null;");

fs.writeFileSync('app/models/rewards_transaction.ts', code);
