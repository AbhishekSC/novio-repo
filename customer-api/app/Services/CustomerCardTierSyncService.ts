import Customer from 'App/Models/Customer';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import NovioCustomerDetailProducer from 'App/Kafka/Producers/NovioCustomerDetailProducer';

class CustomerCardTierSyncService {
  public async syncCardTierToKafka(customerId: number): Promise<void> {
    try {
      const [customer, iobCustomerDetail] = await Promise.all([
        Customer.query()
          .where({ id: customerId })
          .preload('mobile')
          .preload('customerSbmLeadDetails')
          .preload('customerDcbLeadDetails')
          .preload('customerYesBankLeadDetails')
          .preload('customerSbmSummary')
          .preload('customerDcbSummary')
          .first(),
        IobCustomerDetail.findOneBy({ customerId }),
      ]);

      if (!customer) {
        return;
      }

      const sbmCardIssued =
        !!customer.customerSbmLeadDetails?.cardIssued && !customer.customerSbmSummary?.cardClosed;
      const dcbCardIssued =
        !!customer.customerDcbLeadDetails?.cardIssued && !customer.customerDcbSummary?.cardClosed;
      const yesBankCardIssued = !!customer.customerYesBankLeadDetails?.isCardIssued;
      const iobCardIssued = !!iobCustomerDetail?.cardIssued;

      const cardIssuedDate =
        customer.customerSbmLeadDetails?.cardIssuedDate ||
        customer.customerDcbLeadDetails?.cardIssuedDate ||
        customer.customerYesBankLeadDetails?.cardIssuedDate ||
        undefined;

      await NovioCustomerDetailProducer.send({
        customerId: customer.id,
        novioCode: customer.code,
        fullName: customer.fullName,
        mobile: customer.mobile?.mobile ? Number(customer.mobile.mobile) : undefined,
        cardIssuedDate: cardIssuedDate ? String(cardIssuedDate) : undefined,
        cardSummary: {
          sbm: {
            cardIssued: sbmCardIssued,
            creditCardThreshold: customer.customerSbmLeadDetails?.creditCardThreshold ?? undefined,
            cardClosed: !customer.customerSbmSummary?.cardClosed ? false : true,
          },
          dcb: {
            cardIssued: dcbCardIssued,
            creditCardThreshold: customer.customerDcbLeadDetails?.creditCardThreshold ?? undefined,
            cardClosed: !customer.customerDcbSummary?.cardClosed ? false : true,
            entityId: customer.customerDcbLeadDetails?.entityId ?? undefined,
          },
          yesBank: {
            isCardIssued: yesBankCardIssued,
          },
          iob: {
            isCardIssued: iobCardIssued,
            fdAmount: iobCustomerDetail?.meta?.fdAmount ?? undefined,
          },
          sbmStatus: sbmCardIssued ? 'CARD_ISSUED' : undefined,
          dcbStatus: dcbCardIssued ? 'CARD_ISSUED' : undefined,
          iobStatus: iobCardIssued ? 'CARD_ISSUED' : undefined,
          yesBankStatus: yesBankCardIssued ? 'CARD_ISSUED' : undefined,
          sbmThreshold: customer.customerSbmLeadDetails?.creditCardThreshold ?? undefined,
          dcbThreshold: customer.customerDcbLeadDetails?.creditCardThreshold ?? undefined,
          iobFdAmount: iobCustomerDetail?.meta?.fdAmount ?? undefined,
        },
      });
    } catch (error) {
      console.error(`Failed to sync card tier to Kafka for customer ${customerId}:`, error);
    }
  }
}

export default new CustomerCardTierSyncService();
