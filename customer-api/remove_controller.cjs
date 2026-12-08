const fs = require('fs');
const path = 'start/routes.ts';
let content = fs.readFileSync(path, 'utf8');

// Find the route that maps to RewardServicePurchaseEligibilityController
content = content.replace(/Route\.post\('\/reward\/purchase\/eligibility', 'RewardServicePurchaseEligibilityController\.check'\)/g, "// Deleted during Phase 3 Voucher Migration (Velocity checks moved locally to reward-service)");

fs.writeFileSync(path, content);
