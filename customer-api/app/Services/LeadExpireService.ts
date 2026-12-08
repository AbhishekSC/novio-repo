import Database from '@ioc:Adonis/Lucid/Database';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import DcbTimeline from 'App/Models/DcbTimeline';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobCustomerTimeline from 'App/Models/IobCustomerTimeline';
import { DcbCustomerStatusEnum } from 'Contracts/enums/DcbSpense';
import { CredilioGildStatusEnum } from 'Contracts/enums/SbmSpense';
import { YesCustomerStatusEnum } from 'Contracts/enums/YesBankEnum';
import { IobStatusEnum } from 'Contracts/enums/Iob';
import { LenderEnum } from 'Contracts/enums/Lender';
import { DateTime } from 'luxon';
import CredilioApiService from 'App/Libraries/CredilioApi';
import { CountType } from 'Contracts/types/Core';
import SbmCustomerTimeline from 'App/Models/SbmCustomerTimeline';
import Customer from 'App/Models/Customer';
import { CreditCardJourneyTypeEnum, NovioLenderEnum } from 'Contracts/enums/Customer';
import CustomerService from 'App/Services/CustomerService';
import ReferEarnService from './ReferEarnService';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import MixPanelQueue from 'App/Queues/MixPanelQueue';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { SbmVersionEnum } from 'Contracts/enums/SbmHeadless';

const EXPIRE_DAYS = 30;
const EXPIRE_DAYS_UPPER = EXPIRE_DAYS + 7;

export type ExpireLeadsResultType = { expiredCount: number };

class LeadExpireService {
  private readonly sbmStatusesToExclude = [
    CredilioGildStatusEnum.APPLICATION_REJECTED,
    CredilioGildStatusEnum.CARD_ISSUED,
    CredilioGildStatusEnum.LEAD_EXPIRED,
  ];

  private readonly dcbStatusesToExclude = [
    DcbCustomerStatusEnum.APPLICATION_REJECTED,
    DcbCustomerStatusEnum.CARD_ISSUED,
    DcbCustomerStatusEnum.LEAD_EXPIRED,
  ];

  private readonly yesBankStatusesToExclude = [
    YesCustomerStatusEnum.REJECTED,
    YesCustomerStatusEnum.CARD_ISSUED,
    YesCustomerStatusEnum.LEAD_EXPIRED,
  ];

  private readonly iobStatusesToExclude = [
    IobStatusEnum.CARD_ISSUED,
    IobStatusEnum.APPLICATION_REJECTED,
    IobStatusEnum.LEAD_EXPIRED,
  ];

  private async emitLeadExpiredEvents({
    lenderName,
    customerId,
    customerLeadId,
  }: {
    lenderName: LenderEnum;
    customerId: number;
    customerLeadId: number;
  }): Promise<void> {
    await CleverTapQueue.send({
      step: CleverTapEventEnum.LEAD_EXPIRED,
      lenderName,
      customerId,
      customerLeadId,
    });

    await MixPanelQueue.send({
      step: MixPanelEventsEnum.LEAD_EXPIRED,
      lenderName,
      customerId,
      customerLeadId,
    });
  }

  public async expireLeads({
    lender,
    batchSize,
    fromDate,
    toDate,
  }: {
    lender: LenderEnum.CREDILIO_GILD | LenderEnum.DCB_NOVIO | LenderEnum.YES_NOVIO | LenderEnum.IOB_NOVIO;
    batchSize: number;
    fromDate?: string;
    toDate?: string;
  }): Promise<ExpireLeadsResultType> {
    const expireWindowStart = fromDate
      ? DateTime.fromFormat(fromDate, 'yyyy-MM-dd').startOf('day').toUTC().toFormat('yyyy-MM-dd HH:mm:ss')
      : DateTime.now().minus({ days: EXPIRE_DAYS_UPPER }).toUTC().toSQL();
    const expireWindowEnd = toDate
      ? DateTime.fromFormat(toDate, 'yyyy-MM-dd').endOf('day').toUTC().toFormat('yyyy-MM-dd HH:mm:ss')
      : DateTime.now().minus({ days: EXPIRE_DAYS }).toUTC().toSQL();
    switch (lender) {
      case LenderEnum.CREDILIO_GILD:
        return this.expireSbmLeads(batchSize, expireWindowStart, expireWindowEnd);
      case LenderEnum.DCB_NOVIO:
        return this.expireDcbLeads(batchSize, expireWindowStart, expireWindowEnd);
      case LenderEnum.YES_NOVIO:
        return this.expireYesBankLeads(batchSize, expireWindowStart, expireWindowEnd);
      case LenderEnum.IOB_NOVIO:
        return this.expireIobLeads(batchSize, expireWindowStart, expireWindowEnd);
    }
  }

  private async expireSbmLeads(
    batchSize: number,
    expireWindowStart: string,
    expireWindowEnd: string,
  ): Promise<ExpireLeadsResultType> {
    let expiredCount = 0;

    const [{ count }] = await SbmCustomerDetail.query()
      .pojo<CountType>()
      .count('*')
      .whereNotIn(SbmCustomerDetail.columnName('status'), this.sbmStatusesToExclude)
      .andWhereBetween(SbmCustomerDetail.columnName('updatedAt'), [expireWindowStart, expireWindowEnd]);

    const loopSize = Math.ceil(count / batchSize);
    let skipCount = 0;

    for (let index = 0; index < loopSize; index++) {
      const leads = await SbmCustomerDetail.query()
        .pojo<{ id: number; customer_id: number; credilio_lead_id: number }>()
        .select(
          SbmCustomerDetail.columnName('id'),
          SbmCustomerDetail.columnName('customerId'),
          SbmCustomerDetail.columnName('credilioLeadId'),
        )
        .whereNotIn(SbmCustomerDetail.columnName('status'), this.sbmStatusesToExclude)
        .andWhereBetween(SbmCustomerDetail.columnName('updatedAt'), [expireWindowStart, expireWindowEnd])
        .orderBy(SbmCustomerDetail.columnName('createdAt'), 'asc')
        .offset(skipCount)
        .limit(batchSize);

      let batchFailedCount = 0;
      for (const lead of leads) {
        const { success } = await CredilioApiService.markLeadExpired(lead.customer_id, lead.credilio_lead_id);
        if (!success) {
          batchFailedCount++;
          continue;
        }

        await Database.transaction(async (trx) => {
          await SbmCustomerDetail.query({ client: trx })
            .where(SbmCustomerDetail.columnName('id'), lead.id)
            .update({ status: CredilioGildStatusEnum.LEAD_EXPIRED, subStatus: null });

          await SbmCustomerTimeline.create(
            {
              status: CredilioGildStatusEnum.LEAD_EXPIRED,
              customerId: lead.customer_id,
            },
            { client: trx },
          );

          const { isCardIssued: isCardIssuedCustomer } = await CustomerService.hasCardIssued(lead.customer_id);

          await Customer.query({ client: trx })
            .where('id', lead.customer_id)
            .update({
              ...(!isCardIssuedCustomer ? { creditCardJourneyType: CreditCardJourneyTypeEnum.DCB } : {}),
              showDcb: true,
              showSbm: false,
              utmSource: null,
              utmCampaign: null,
            });
        });

        await ReferEarnService.expireReferral(lead.customer_id, NovioLenderEnum.SBM, lead.id);

        await this.emitLeadExpiredEvents({
          lenderName: LenderEnum.CREDILIO_GILD,
          customerId: lead.customer_id,
          customerLeadId: lead.credilio_lead_id,
        });

        expiredCount++;
      }

      skipCount += batchFailedCount;
    }

    return { expiredCount };
  }

  private async expireDcbLeads(
    batchSize: number,
    expireWindowStart: string,
    expireWindowEnd: string,
  ): Promise<ExpireLeadsResultType> {
    let expiredCount = 0;

    const [{ count }] = await DcbCustomerDetail.query()
      .pojo<CountType>()
      .count('*')
      .whereNotIn(DcbCustomerDetail.columnName('status'), this.dcbStatusesToExclude)
      .andWhereBetween(DcbCustomerDetail.columnName('updatedAt'), [expireWindowStart, expireWindowEnd]);

    const loopSize = Math.ceil(count / batchSize);
    let skipCount = 0;

    for (let index = 0; index < loopSize; index++) {
      const leads = await DcbCustomerDetail.query()
        .pojo<{ id: number; customer_id: number; credilio_lead_id: number }>()
        .select(
          DcbCustomerDetail.columnName('id'),
          DcbCustomerDetail.columnName('customerId'),
          DcbCustomerDetail.columnName('credilioLeadId'),
        )
        .whereNotIn(DcbCustomerDetail.columnName('status'), this.dcbStatusesToExclude)
        .andWhereBetween(DcbCustomerDetail.columnName('updatedAt'), [expireWindowStart, expireWindowEnd])
        .orderBy(DcbCustomerDetail.columnName('createdAt'), 'asc')
        .offset(skipCount)
        .limit(batchSize);

      let batchFailedCount = 0;
      for (const lead of leads) {
        const { success } = await CredilioApiService.markLeadExpired(lead.customer_id, lead.credilio_lead_id);
        if (!success) {
          batchFailedCount++;
          continue;
        }

        await Database.transaction(async (trx) => {
          await DcbCustomerDetail.query({ client: trx })
            .where(DcbCustomerDetail.columnName('id'), lead.id)
            .update({ status: DcbCustomerStatusEnum.LEAD_EXPIRED, subStatus: null });

          await DcbTimeline.create(
            {
              status: DcbCustomerStatusEnum.LEAD_EXPIRED,
              customerId: lead.customer_id,
            },
            { client: trx },
          );

          await Customer.query({ client: trx }).where('id', lead.customer_id).update({
            creditCardJourneyType: CreditCardJourneyTypeEnum.SBM,
            showSbm: true,
            showDcb: false,
            sbmVersion: SbmVersionEnum.SMT,
            utmSource: null,
            utmCampaign: null,
          });
        });

        await ReferEarnService.expireReferral(lead.customer_id, NovioLenderEnum.DCB, lead.id);

        await this.emitLeadExpiredEvents({
          lenderName: LenderEnum.DCB_NOVIO,
          customerId: lead.customer_id,
          customerLeadId: lead.credilio_lead_id,
        });

        expiredCount++;
      }

      skipCount += batchFailedCount;
    }

    return { expiredCount };
  }

  private async expireYesBankLeads(
    batchSize: number,
    expireWindowStart: string,
    expireWindowEnd: string,
  ): Promise<ExpireLeadsResultType> {
    let expiredCount = 0;

    const [{ count }] = await YesBankCustomerDetail.query()
      .pojo<CountType>()
      .count('*')
      .whereNotIn(YesBankCustomerDetail.columnName('status'), this.yesBankStatusesToExclude)
      .andWhereBetween(YesBankCustomerDetail.columnName('updatedAt'), [expireWindowStart, expireWindowEnd]);

    const loopSize = Math.ceil(count / batchSize);
    let skipCount = 0;

    for (let index = 0; index < loopSize; index++) {
      const leads = await YesBankCustomerDetail.query()
        .pojo<{ id: number; customer_id: number; credilio_lead_id: number }>()
        .select(
          YesBankCustomerDetail.columnName('id'),
          YesBankCustomerDetail.columnName('customerId'),
          YesBankCustomerDetail.columnName('credilioLeadId'),
        )
        .whereNotIn(YesBankCustomerDetail.columnName('status'), this.yesBankStatusesToExclude)
        .andWhereBetween(YesBankCustomerDetail.columnName('updatedAt'), [expireWindowStart, expireWindowEnd])
        .orderBy(YesBankCustomerDetail.columnName('createdAt'), 'asc')
        .offset(skipCount)
        .limit(batchSize);

      let batchFailedCount = 0;
      for (const lead of leads) {
        const { success } = await CredilioApiService.markLeadExpired(lead.customer_id, lead.credilio_lead_id);
        if (!success) {
          batchFailedCount++;
          continue;
        }

        await Database.transaction(async (trx) => {
          await YesBankCustomerDetail.query({ client: trx })
            .where(YesBankCustomerDetail.columnName('id'), lead.id)
            .update({ status: YesCustomerStatusEnum.LEAD_EXPIRED, subStatus: null });

          await trx.rawQuery(
            `UPDATE ${Customer.table}
              SET meta = COALESCE(meta, '{}'::jsonb) || '{"isEligibleForYesNovio": false}'::jsonb
              WHERE id = ?`,
            [lead.customer_id],
          );

          await Customer.query({ client: trx }).where('id', lead.customer_id).update({
            utmSource: null,
            utmCampaign: null,
          });
        });

        await ReferEarnService.expireReferral(lead.customer_id, NovioLenderEnum.YES, lead.id);

        await this.emitLeadExpiredEvents({
          lenderName: LenderEnum.YES_NOVIO,
          customerId: lead.customer_id,
          customerLeadId: lead.credilio_lead_id,
        });

        expiredCount++;
      }

      skipCount += batchFailedCount;
    }

    return { expiredCount };
  }

  private async expireIobLeads(
    batchSize: number,
    expireWindowStart: string,
    expireWindowEnd: string,
  ): Promise<ExpireLeadsResultType> {
    let expiredCount = 0;

    const [{ count }] = await IobCustomerDetail.query()
      .pojo<CountType>()
      .count('*')
      .whereNotIn(IobCustomerDetail.columnName('status'), this.iobStatusesToExclude)
      .andWhereBetween(IobCustomerDetail.columnName('updatedAt'), [expireWindowStart, expireWindowEnd]);

    const loopSize = Math.ceil(count / batchSize);
    let skipCount = 0;

    for (let index = 0; index < loopSize; index++) {
      const leads = await IobCustomerDetail.query()
        .pojo<{ id: number; customer_id: number; credilio_lead_id: number }>()
        .select(
          IobCustomerDetail.columnName('id'),
          IobCustomerDetail.columnName('customerId'),
          IobCustomerDetail.columnName('credilioLeadId'),
        )
        .whereNotIn(IobCustomerDetail.columnName('status'), this.iobStatusesToExclude)
        .andWhereBetween(IobCustomerDetail.columnName('updatedAt'), [expireWindowStart, expireWindowEnd])
        .orderBy(IobCustomerDetail.columnName('createdAt'), 'asc')
        .offset(skipCount)
        .limit(batchSize);

      let batchFailedCount = 0;
      for (const lead of leads) {
        if (lead.credilio_lead_id) {
          const { success } = await CredilioApiService.markLeadExpired(lead.customer_id, lead.credilio_lead_id);
          if (!success) {
            batchFailedCount++;
            continue;
          }
        }

        await Database.connection('iob').transaction(async (iobTrx) => {
          await IobCustomerDetail.query({ client: iobTrx })
            .where(IobCustomerDetail.columnName('id'), lead.id)
            .update({ status: IobStatusEnum.LEAD_EXPIRED, subStatus: null });

          await IobCustomerTimeline.create(
            {
              customerId: lead.customer_id,
              iobCustomerDetailId: lead.id,
              status: IobStatusEnum.LEAD_EXPIRED,
              subStatus: null,
            },
            { client: iobTrx },
          );
        });

        await Database.transaction(async (trx) => {
          await Customer.query({ client: trx }).where('id', lead.customer_id).update({
            creditCardJourneyType: CreditCardJourneyTypeEnum.SBM,
            showSbm: true,
            showDcb: false,
            showIob: false,
            sbmVersion: SbmVersionEnum.SMT,
            utmSource: null,
            utmCampaign: null,
          });
        });

        await ReferEarnService.expireReferral(lead.customer_id, NovioLenderEnum.IOB, lead.id);

        await this.emitLeadExpiredEvents({
          lenderName: LenderEnum.IOB_NOVIO,
          customerId: lead.customer_id,
          customerLeadId: lead.credilio_lead_id,
        });

        expiredCount++;
      }

      skipCount += batchFailedCount;
    }

    return { expiredCount };
  }
}

export default new LeadExpireService();
