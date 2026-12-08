const fs = require('fs');
let sourceCode = fs.readFileSync('/Users/apple/projects/customer-api/app/Services/RewardsService.ts', 'utf8');

const classStart = sourceCode.indexOf('class RewardsService {');
let startCode = sourceCode.substring(0, classStart);
let mainCode = sourceCode.substring(classStart);

const methodsToExtract = [
  'getRewardsTransactionHistory',
  'rewardsTransactionHistoryQueryCondition',
  'getHeadTitleForTransactionHistory',
  'getLogoForTransactionHistory',
  'getVoucherAssetMap',
  'normalizeTransactionAmount',
  'getBookingFinalAmountById',
  'hydrateFlightEarnedTransactionAmounts',
  'hydrateCompletedFlightBookingTransactionAmounts',
  'getBookingRefundHistoryTotals',
  'hydrateFlightBookingRefundTransactionAmounts'
];

let extractedMethodsCode = '';
// Using a basic regex to grab methods based on structure
methodsToExtract.forEach(m => {
  const methodRegex = new RegExp(`(public\\s+|private\\s+|async\\s+)?(async\\s+)?${m}\\([\\s\\S]*?\\)\\s*:\\s*(?:Promise<[^>]+>|[\\w<>\\[\\]]+)\\s*\\{[\\s\\S]*?\\n  \\}`, 'g');
  const match = mainCode.match(methodRegex);
  if (match) {
    // some methods might be tricky to match perfectly with regex.
  }
});
