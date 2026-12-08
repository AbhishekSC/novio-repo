import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import Customer from 'App/Models/Customer';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import NovioCardsService from 'App/Services/NovioCardsService';

// Distinct from RewardServiceCardTierController's `cardIssued` field — that
// one drives voucher pricing-tier selection and has known data-quality gaps
// (raw YesBank flag instead of status, IOB omitted from the aggregate) that
// predate this migration. This endpoint exists for OnArrival's eligibility
// gate specifically, which must match NovioCardsService.hasAnyNovioCardIssued
// exactly (correctly excludes closed cards, includes IOB).
export default class RewardServiceCardIssuedStatusController {
  public async show({ params, response }: HttpContextContract): Promise<void> {
    const customerId = Number(params.id);
    const [customer, iobCustomerDetail] = await Promise.all([
      Customer.query()
        .where({ id: customerId })
        .preload('customerSbmLeadDetails')
        .preload('customerDcbLeadDetails')
        .preload('customerYesBankLeadDetails')
        .preload('customerSbmSummary')
        .preload('customerDcbSummary')
        .first(),
      IobCustomerDetail.findOneBy({ customerId }),
    ]);

    if (!customer) {
      response.status(404).send({ message: 'Customer not found' });
      return;
    }

    const hasCardIssued = await NovioCardsService.hasAnyNovioCardIssued(customer, iobCustomerDetail);

    response.status(200).send({ customerId, hasCardIssued });
  }
}
