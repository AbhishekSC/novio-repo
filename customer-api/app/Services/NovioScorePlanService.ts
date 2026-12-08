import NovioScorePlan from 'App/Models/NovioScorePlan';
import Utils from '../Utils/Utils';

class NovioScorePlanService {
  public async getEligiblePlans({
    isNtc,
    isCardIssuedCustomer,
    isUpiCustomer,
    isNewCustomer,
    fdAmount,
    hasUsedFreeMonths,
    score,
    appVersion,
  }: {
    isNtc?: boolean;
    isCardIssuedCustomer?: boolean;
    isUpiCustomer?: boolean;
    isNewCustomer?: boolean;
    fdAmount?: number;
    hasUsedFreeMonths?: boolean;
    score?: number;
    appVersion?: string;
  }): Promise<NovioScorePlan[]> {
    const baseQuery = NovioScorePlan.query().where('isActive', true);

    if (isNtc !== undefined && isNtc !== null) {
      baseQuery.where(NovioScorePlan.columnName('eligibleForNtc'), isNtc as boolean);
    }
    if (
      appVersion &&
      !Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.NOVIO_COSTING_ROLLOUT_APP_VERSION)
    ) {
      baseQuery.whereNotNull(NovioScorePlan.columnName('minScore'));
      if (isCardIssuedCustomer !== undefined && isCardIssuedCustomer !== null) {
        baseQuery.where(NovioScorePlan.columnName('eligibleForCardIssuedCustomer'), isCardIssuedCustomer as boolean);
      }

      if (score !== undefined && score !== null) {
        baseQuery
          .where(NovioScorePlan.columnName('minScore'), '<=', score as number)
          .andWhere(NovioScorePlan.columnName('maxScore'), '>=', score as number);
      }
      return baseQuery.orderBy('discountedRate', 'asc');
    }
    if (isCardIssuedCustomer) {
      const cobrandFdAmount = fdAmount ?? 0;

      if (cobrandFdAmount >= 25000) {
        baseQuery.where('fdAmount', 25000).where(NovioScorePlan.columnName('eligibleForCardIssuedCustomer'), true);
      } else if (cobrandFdAmount >= 10000) {
        baseQuery.where('fdAmount', 10000).where(NovioScorePlan.columnName('eligibleForCardIssuedCustomer'), true);
      } else if (cobrandFdAmount >= 5000) {
        if (hasUsedFreeMonths) {
          baseQuery.where('fdAmount', 5000).where(NovioScorePlan.columnName('freeMonths'), 0);
        } else {
          baseQuery.where('fdAmount', 5000).where(NovioScorePlan.columnName('freeMonths'), '>', 0);
        }
      } else {
        baseQuery.where('fdAmount', 2000).where(NovioScorePlan.columnName('eligibleForCardIssuedCustomer'), true);
      }
    } else if (isUpiCustomer) {
      baseQuery.where(NovioScorePlan.columnName('eligibleForUpi'), true);
    } else if (isNewCustomer) {
      baseQuery.where(NovioScorePlan.columnName('eligibleForNewCustomer'), true);
    }

    return baseQuery.orderBy('discountedRate', 'asc');
  }
}

export default new NovioScorePlanService();
