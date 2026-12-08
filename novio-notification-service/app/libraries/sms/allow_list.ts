import env from '#start/env';
import CommonHelper from '#helpers/common';

const parseList = (raw?: string): string[] =>
  (raw ?? '')
    .split(',')
    .map((mobile) => CommonHelper.normalizeMobile(mobile.trim()))
    .filter(Boolean);

/**
 * Mirrors customer-api `SmsQueue.isMobileInAllowList`: in non-production, when
 * `CHECK_SMS_ALLOW_LIST` is on, a mobile must be present in `SMS_ALLOW_LIST` or
 * the send is blocked entirely (hard gate — unlike email's soft filter).
 * Production always passes through.
 */
export const isMobileAllowed = (mobile: string): boolean => {
  if (CommonHelper.isProduction() || !env.get('CHECK_SMS_ALLOW_LIST', false)) {
    return true;
  }
  return parseList(env.get('SMS_ALLOW_LIST')).includes(CommonHelper.normalizeMobile(mobile));
};
