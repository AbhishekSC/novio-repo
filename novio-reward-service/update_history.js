const fs = require('fs');

let content = fs.readFileSync('app/services/rewards_transaction_history_service.ts', 'utf8');

// 1. Add FLIGHT_EARNED, HOTEL_EARNED, HOTEL_BOOKING titles and logos
content = content.replace(
  `      if (purpose === RewardsTransactionPurposeEnum.PROMO_EARNED) {`,
  `      if (purpose === RewardsTransactionPurposeEnum.FLIGHT_EARNED) {
        return 'novio flight booking';
      } else if (purpose === RewardsTransactionPurposeEnum.PROMO_EARNED) {`
);

content = content.replace(
  `    if (type === RewardsTransactionTypeEnum.DEBIT && purpose === RewardsTransactionPurposeEnum.FLIGHT_BOOKING) {
      return 'Flight Booking';
    }`,
  `    if (type === RewardsTransactionTypeEnum.DEBIT) {
      if (purpose === RewardsTransactionPurposeEnum.FLIGHT_BOOKING) {
        return 'novio flight booking';
      }
    }`
);

// logo for DEBIT
content = content.replace(
  `      if (purpose === RewardsTransactionPurposeEnum.VOUCHER_PURCHASE) {
        return '';
      }`,
  `      if (purpose === RewardsTransactionPurposeEnum.FLIGHT_BOOKING) {
        return 'https://cdn.novio.in/static/icons/flight-icon.png';
      }
      if (purpose === RewardsTransactionPurposeEnum.HOTEL_BOOKING) {
        return '';
      }
      if (purpose === RewardsTransactionPurposeEnum.VOUCHER_PURCHASE) {
        return '';
      }`
);

// logo for CREDIT
content = content.replace(
  `    if (purpose === RewardsTransactionPurposeEnum.PROMO_EARNED) {`,
  `    if (purpose === RewardsTransactionPurposeEnum.PROMO_EARNED) {
      if (source === TRAVEL_PROMO_COINS_SOURCE) {
        return 'https://cdn.novio.in/static/icons/flight-icon.png';
      }
      return 'https://cdn.novio.in/static/icons/promo-icon.png';
    }
    if (purpose === RewardsTransactionPurposeEnum.FLIGHT_EARNED) {
      return 'https://cdn.novio.in/static/icons/flight-icon.png';
    }
    if (purpose === RewardsTransactionPurposeEnum.HOTEL_EARNED) {
      return '';
    }`
);

// wait, let's just rewrite the whole file cleanly.
