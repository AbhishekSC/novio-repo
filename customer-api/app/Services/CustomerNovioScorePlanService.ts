import CustomerNovioScorePlan from 'App/Models/CustomerNovioScorePlan';
import { NovioScorePlanStatusEnum } from 'Contracts/enums/NovioScore';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';

class CustomerNovioScorePlansService {
  public async doesCustomerHaveActiveNovioScorePlan(customerId: number): Promise<boolean> {
    const now = DateTime.now().toISO();
    const [{ count }] = await CustomerNovioScorePlan.query()
      .pojo<CountType>()
      .count('*')
      .where({
        customerId,
        status: NovioScorePlanStatusEnum.ACTIVE,
      })
      .whereRaw(`${CustomerNovioScorePlan.queryColumn('endDate')} > '${now}'`);

    return !!count;
  }

  public async doesCustomerHaveInProgressTransaction(customerId: number): Promise<boolean> {
    const [{ count }] = await CustomerNovioScorePlan.query().pojo<CountType>().count('*').where({
      customerId,
      status: NovioScorePlanStatusEnum.IN_PROGRESS,
    });

    return !!count;
  }

  public async getActiveNovioScorePlan(customerId: number): Promise<CustomerNovioScorePlan | null> {
    const now = DateTime.now().toISO();
    return CustomerNovioScorePlan.query()
      .where({
        customerId,
        status: NovioScorePlanStatusEnum.ACTIVE,
      })
      .whereRaw(`${CustomerNovioScorePlan.queryColumn('endDate')} > '${now}'`)
      .orderBy('created_at', 'desc')
      .first();
  }

  public async hasCustomerUsedFreeMonthsPlan(customerId: number): Promise<boolean> {
    const freeCyclePlan = await CustomerNovioScorePlan.query()
      .where({ customerId })
      .whereRaw(`${CustomerNovioScorePlan.queryColumn('meta')}->>'freeWindowStartDate' IS NOT NULL`)
      .orderBy('created_at', 'desc')
      .first();

    if (!freeCyclePlan) {
      return false;
    }

    if (freeCyclePlan.meta?.hasUsedFreeMonths) {
      return true;
    }

    const freeMonths = freeCyclePlan.meta.planDetails?.freeMonths;
    const validity = freeCyclePlan.meta.planDetails?.validity;

    if (!freeMonths || !validity) {
      return false;
    }

    const freeWindowTotalDays = freeMonths * validity;
    const windowEnd = DateTime.fromISO(freeCyclePlan.meta.freeWindowStartDate ?? '').plus({
      days: freeWindowTotalDays,
    });
    return windowEnd.isValid && DateTime.now() > windowEnd;
  }

  public async numberOfFreeMonthsUsed(customerId: number): Promise<{
    counter: number;
    hasUsedFreeMonths: boolean;
    freeWindowStartDate: string | null;
  }> {
    const planDetails = await CustomerNovioScorePlan.query()
      .where({ customerId })
      .whereRaw(`${CustomerNovioScorePlan.queryColumn('meta')}->>'freeSubscriptionsUsed' IS NOT NULL`)
      .orderBy('created_at', 'desc')
      .first();

    if (!planDetails) {
      return { counter: 0, hasUsedFreeMonths: false, freeWindowStartDate: null };
    }

    return {
      counter: planDetails.meta?.freeSubscriptionsUsed ?? 0,
      hasUsedFreeMonths: planDetails.meta?.hasUsedFreeMonths ?? false,
      freeWindowStartDate: planDetails.meta?.freeWindowStartDate ?? null,
    };
  }
}

export default new CustomerNovioScorePlansService();
