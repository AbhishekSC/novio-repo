const fs = require('fs');

let customerCode = fs.readFileSync('/Users/apple/projects/customer-api/app/Services/RewardsService.ts', 'utf8');

let startIndex = customerCode.indexOf('  private normalizeTransactionAmount');
let endIndex = customerCode.indexOf('  public async getCustomersTotalCoins');

let extractedCode = customerCode.substring(startIndex, endIndex);

// We need to replace `RewardsTransaction.queryColumn` since Adonis 6 doesn't have it natively or it might be different.
// Wait, customer-api has `RewardsTransaction.queryColumn`. In Adonis 6, we just use column names or `db.raw`.
// I will keep it identical by defining `queryColumn` on models or just replacing it with the string.
