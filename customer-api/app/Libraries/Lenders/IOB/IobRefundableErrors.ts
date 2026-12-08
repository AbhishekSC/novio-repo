import { IobApiStepEnum } from 'Contracts/enums/Iob';

export const FD_REFUND_ELIGIBLE_ERROR_CODES: Partial<Record<IobApiStepEnum, string[]>> = {
  [IobApiStepEnum.DEPOSIT_ACCOUNT_OPENING]: ['W0205'],
  [IobApiStepEnum.CREATE_CIF]: ['CIF0067'],
  // [IobApiStepEnum.LIEN_MARK]: [],
  // [IobApiStepEnum.ISG_CARD_SETUP]: [],
};

function extractErrorCode(step: IobApiStepEnum, response: Record<string, unknown> | null): string | null {
  if (!response) {
    return null;
  }

  switch (step) {
    case IobApiStepEnum.DEPOSIT_ACCOUNT_OPENING:
      return (response?.errorCode as string) || null;
    case IobApiStepEnum.CREATE_CIF:
      return (response?.errorCode as string) || null;
    // case IobApiStepEnum.LIEN_MARK:
    //   return null;
    // case IobApiStepEnum.ISG_CARD_SETUP:
    //   return null;
    default:
      return null;
  }
}

export function isFdRefundEligibleError(step: IobApiStepEnum, response: Record<string, unknown> | null): boolean {
  const errorCode = extractErrorCode(step, response);
  if (!errorCode) {
    return false;
  }

  const eligibleCodes = FD_REFUND_ELIGIBLE_ERROR_CODES[step] ?? [];
  return eligibleCodes.includes(errorCode);
}
