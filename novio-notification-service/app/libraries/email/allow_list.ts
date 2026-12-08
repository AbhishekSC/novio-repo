import env from '#start/env';
import CommonHelper from '#helpers/common';

export type AllowListResult = {
  allowed: string[];
  blocked: string[];
};

const parseList = (raw?: string): string[] =>
  (raw ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

export const filterAllowedRecipients = (recipients: string[]): AllowListResult => {
  if (CommonHelper.isProduction() || !env.get('CHECK_EMAIL_ALLOW_LIST', false)) {
    return { allowed: recipients, blocked: [] };
  }

  const allowList = parseList(env.get('EMAIL_ALLOW_LIST'));
  const allowed: string[] = [];
  const blocked: string[] = [];

  for (const recipient of recipients) {
    if (allowList.includes(recipient.trim().toLowerCase())) {
      allowed.push(recipient);
    } else {
      blocked.push(recipient);
    }
  }

  return { allowed, blocked };
};
