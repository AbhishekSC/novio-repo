import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import Customer from 'App/Models/Customer';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';

// novio-reward-service's voucher pricing-tier resolution needs the same
// bank-card lead-detail data VoucherPricingService.getCustomerPricingTier()
// used to read locally — fetched fresh on every call (no cache), same
// reasoning as the customer-profile endpoint: these lead-detail records are
// written from dozens of scattered call sites across the lender
// integrations, so a synced cache risks silently going stale if a write
// site is ever missed.
export default class RewardServiceCardTierController {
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

    const sbmCardIssued =
      !!customer.customerSbmLeadDetails?.cardIssued && !customer.customerSbmSummary?.cardClosed;
    const dcbCardIssued =
      !!customer.customerDcbLeadDetails?.cardIssued && !customer.customerDcbSummary?.cardClosed;
    const yesBankCardIssued = !!customer.customerYesBankLeadDetails?.isCardIssued;

    response.status(200).send({
      sbm: {
        cardIssued: sbmCardIssued,
        creditCardThreshold: customer.customerSbmLeadDetails?.creditCardThreshold ?? null,
      },
      dcb: {
        cardIssued: dcbCardIssued,
        creditCardThreshold: customer.customerDcbLeadDetails?.creditCardThreshold ?? null,
      },
      yesBank: { isCardIssued: yesBankCardIssued },
      iob: {
        isCardIssued: !!iobCustomerDetail?.cardIssued,
        fdAmount: iobCustomerDetail?.meta?.fdAmount ?? null,
      },
      cardIssued: sbmCardIssued || dcbCardIssued || yesBankCardIssued,
      cardIssuedDate:
        customer.customerSbmLeadDetails?.cardIssuedDate ||
        customer.customerDcbLeadDetails?.cardIssuedDate ||
        customer.customerYesBankLeadDetails?.cardIssuedDate ||
        null,
    });
  }
}
