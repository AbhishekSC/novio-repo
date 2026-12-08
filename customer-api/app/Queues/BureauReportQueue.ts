import BureauReportQueueLog from 'App/Models/BureauReportQueueLog';
import Customer from 'App/Models/Customer';
import { BureauRatingEnum, BureauReportTypeEnum, BureauReportUpdateAction } from 'Contracts/enums/Bureau';
import { BureauProviderEnum, BureauSourceEnum, OnboardingCustomerBureauTypeEnum } from 'Contracts/enums/Core';
import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import Mobile from 'App/Models/Mobile';
import RecommendationService from 'App/Services/RecommendationService';
import { LenderEnum } from 'Contracts/enums/Lender';
import YesBankCustomerService from 'App/Services/YesBankCustomerService';
import { OnboardingLenderDeeplinkAssignmentEnum } from 'Contracts/enums/ScreenView';
import CleverTapQueue from './CleverTapQueue';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import MixPanelQueue from './MixPanelQueue';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import CustomerService from 'App/Services/CustomerService';
import _ from 'lodash';
import BureauService from 'App/Services/BureauService';
import Event from '@ioc:Adonis/Core/Event';
import BureauReport from 'App/Models/BureauReport';
import { BureauReportDataType } from 'Contracts/types/Bureau';
import CustomerNovioScoreHistoryService from 'App/Services/CustomerNovioScoreHistoryService';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';

export type BureauReportQueueOptions = {
  customerId: number;
  isRefresh?: boolean;
};

type BureauReportQueuePayloadType = {
  bureauReportLogId: number;
};

class BureauReportQueue extends BaseKafkaQueue<BureauReportQueuePayloadType> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected async storeError({ bureauReportLogId }: BureauReportQueuePayloadType, error: any): Promise<void> {
    const errorDetails =
      error.messages && _.isObject(error.messages)
        ? Object.entries(error.messages)
            .map((msg) => msg.join(' - '))
            .join(',')
        : error.messages || error.message || error;

    await BureauReportQueueLog.validateUpdate(bureauReportLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails,
    });
  }

  public async send(options: BureauReportQueueOptions): Promise<void> {
    const bureauReportLog = await BureauReportQueueLog.validateCreate(options);
    try {
      await this.add({ bureauReportLogId: bureauReportLog.id });
    } catch (error) {
      await this.storeError({ bureauReportLogId: bureauReportLog.id }, error);
    }
  }

  public async retry({ bureauReportLogId }: BureauReportQueuePayloadType): Promise<void> {
    try {
      await this.add({ bureauReportLogId });
    } catch (error) {
      await this.storeError({ bureauReportLogId }, error);
    }
  }

  public async process({ bureauReportLogId }: BureauReportQueuePayloadType): Promise<boolean> {
    const bureauReportLog = await BureauReportQueueLog.find(bureauReportLogId);
    if (!bureauReportLog) {
      return false;
    }

    if (bureauReportLog.processed) {
      return true;
    }

    const bureauFetchInProgress = await BureauReportQueueLog.query()
      .where('customerId', bureauReportLog.customerId)
      .andWhere('processed', false)
      .andWhereNot('id', bureauReportLog.id)
      .andWhere('createdAt', '>=', DateTime.now().minus({ minutes: 10 }).toISO())
      .first();

    if (bureauFetchInProgress) {
      Object.assign(bureauReportLog, {
        processed: true,
        error: false,
        processedAt: DateTime.now(),
        errorDetails: null,
        errorAt: null,
        remark: `Report fetching already in progress for this customer under log ID : ${bureauFetchInProgress.id}`,
      });

      await bureauReportLog.save();
      return true;
    }

    try {
      const customer = await Customer.find(bureauReportLog.customerId);
      await customer?.load('customerSbmLeadDetails');
      await customer?.load('customerYesBankLeadDetails');
      await customer?.load('customerDcbLeadDetails');
      if (!customer) {
        throw 'Customer not found';
      }
      const mobile = await Mobile.findOneBy({ customerId: customer?.id });

      const iobCustomerDetail = await IobCustomerDetail.findBy('customerId', customer.id);

      const isRefresh = bureauReportLog.isRefresh ?? false;

      const bureauReport = await BureauService.fetchBureauReport({ customerId: customer.id, customer });
      const fetchDate = bureauReport?.fetchDate ? DateTime.fromISO(bureauReport.fetchDate) : DateTime.now();

      const existingBureau = await BureauReport.findOneBy({ customerId: customer.id });
      const report = bureauReport?.report;
      if (report) {
        await this.handleBureauRefreshEvents({
          customer,
          fetchDate,
          report,
          existingBureauReport: existingBureau?.report as BureauReportDataType,
        });
      }

      let shouldRegeneratePdf = false;
      if (fetchDate && existingBureau?.fetchDate !== fetchDate) {
        shouldRegeneratePdf = true;
      }

      await BureauService.storeOrUpdateBureauReport({
        action: existingBureau ? BureauReportUpdateAction.UPDATE : BureauReportUpdateAction.CREATE,
        report,
        customerId: customer.id,
        fetchDate,
        type: bureauReport?.type ?? BureauReportTypeEnum.NTC,
        bureauProvider: bureauReport?.provider ?? BureauProviderEnum.CRIF,
      });

      if (bureauReport?.report) {
        await CustomerNovioScoreHistoryService.createOrUpdateCustomerNovioScoreHistory(
          customer.id,
          bureauReport.report.score,
          fetchDate,
        );
      }

      const bureauRating = bureauReport?.bureauRating ?? BureauRatingEnum.NEW_TO_CREDIT;

      const bureauMeta = {
        bureauScore:
          bureauReport?.bureauRating && bureauReport.bureauRating !== BureauRatingEnum.NEW_TO_CREDIT
            ? report?.score
            : null,
        bureauRating,
        bureauProvider: bureauReport?.provider ?? BureauProviderEnum.CRIF,
      };

      let meta = {
        ...customer.meta,
        ...(isRefresh
          ? {}
          : {
              onboardingCustomerSource: BureauSourceEnum.NOVIO,
              onboardingCustomerBureauType:
                bureauReport?.customerReportType ?? OnboardingCustomerBureauTypeEnum.NON_BUREAU,
            }),
        ...bureauMeta,
      };

      const previousIsEligibleForYesNovio = customer.meta?.isEligibleForYesNovio;
      let isEligibleForYesNovio: boolean | undefined = previousIsEligibleForYesNovio;
      let bureauCheckStatus = true;

      const isBureauFetchWaitingPeriodCompleted = await CustomerService.doesBureauFetchWaitingPeriodCompleted(
        customer as Customer,
      );
      if (
        bureauRating !== BureauRatingEnum.NEW_TO_CREDIT &&
        !customer.customerSbmLeadDetails &&
        !customer.customerYesBankLeadDetails &&
        !customer.customerDcbLeadDetails &&
        !iobCustomerDetail &&
        !isBureauFetchWaitingPeriodCompleted &&
        !customer.meta?.lenderDeeplink?.isReAssignedFromDeepLink
      ) {
        isEligibleForYesNovio = false;
        const { creditCard } = await RecommendationService.getEligibilityForYesNovio(mobile as Mobile);
        if (creditCard.noOfCards) {
          isEligibleForYesNovio = !!creditCard.data.find((card) => card.lenderId === LenderEnum.YES_NOVIO);
          if (isEligibleForYesNovio) {
            const data = {
              customerId: customer.id,
              deeplinkType:
                customer?.meta?.lenderDeeplink?.onboardingAssignment || OnboardingLenderDeeplinkAssignmentEnum.NONE,
              yesEligible: true,
            };
            await YesBankCustomerService.sendYesEligibleEvent({
              status: true,
              ...data,
            });
          }
        }
        bureauCheckStatus = true;
      }

      if (bureauRating === BureauRatingEnum.NEW_TO_CREDIT) {
        isEligibleForYesNovio = false;
        bureauCheckStatus = false;
      }
      const data = {
        customerId: customer.id,
        deeplinkType:
          customer?.meta?.lenderDeeplink?.onboardingAssignment || OnboardingLenderDeeplinkAssignmentEnum.NONE,
        sbmEligible: true,
        ...(isEligibleForYesNovio !== undefined ? { yesEligible: isEligibleForYesNovio } : {}),
      };
      await Promise.all([
        YesBankCustomerService.sendSbmEligibleEvent({
          status: true,
          ...data,
        }),
        CleverTapQueue.send({
          step: CleverTapEventEnum.BUREAU_CHECK,
          status: bureauCheckStatus,
          ...data,
        }),
        MixPanelQueue.send({
          step: MixPanelEventsEnum.BUREAU_CHECK,
          status: bureauCheckStatus,
          ...data,
        }),
      ]);

      meta = Object.assign(meta, {
        isBureauPullSuccessful: true,
        isEligibleForSbmNovio: true,
        ...(isEligibleForYesNovio !== undefined ? { isEligibleForYesNovio } : {}),
      });

      await Customer.validateUpdate(customer.id, {
        meta,
        isBureauReportPdfGenerated: shouldRegeneratePdf ? false : customer.isBureauReportPdfGenerated,
      });

      Object.assign(bureauReportLog, {
        report: bureauReport?.report,
        processed: true,
        error: false,
        processedAt: DateTime.now(),
        errorDetails: null,
        errorAt: null,
      });

      await bureauReportLog.save();

      await BureauReportQueueLog.query()
        .where({ customerId: bureauReportLog.customerId, error: true })
        .andWhereNot({ id: bureauReportLog.id })
        .update({
          processed: true,
          error: false,
          processedAt: DateTime.now(),
          remark: `Report fetched for this customer under log ID : ${bureauReportLog.id}`,
        });

      return true;
    } catch (error) {
      await Promise.all([
        CleverTapQueue.send({
          step: CleverTapEventEnum.BUREAU_CHECK,
          status: false,
          customerId: bureauReportLog.customerId,
        }),
        MixPanelQueue.send({
          step: MixPanelEventsEnum.BUREAU_CHECK,
          status: false,
          customerId: bureauReportLog.customerId,
        }),
      ]);
      await this.storeError({ bureauReportLogId: bureauReportLog.id }, error);
      return false;
    }
  }

  public async handleBureauRefreshEvents({
    customer,
    fetchDate,
    report,
    existingBureauReport,
  }: {
    customer: Customer;
    fetchDate: DateTime;
    report: BureauReportDataType;
    existingBureauReport?: BureauReportDataType;
  }): Promise<void> {
    const newScore = report.score;
    const previousScore = existingBureauReport?.score;
    const isValidPreviousScore = previousScore !== undefined && previousScore !== null;
    const scoreChange = isValidPreviousScore ? String(newScore - previousScore) : '';
    const scoreChangeIncrease = isValidPreviousScore
      ? newScore > previousScore
        ? 'Yes'
        : newScore === previousScore
        ? 'No Change'
        : 'No'
      : 'N/A';

    const eventPayload = {
      customerId: customer.id,
      updateDate: fetchDate.toFormat('dd-MM-yyyy'),
      updatedScore: report.score || 0,
      scoreChange: scoreChange,
      scoreChangeIncrease: scoreChangeIncrease,
      accountsWithAdverseRemarks: report.totalAdvereseRemarkedAccountCount || 0,
      overdue: report.totalOverdueAmount || 0,
      latePayment: report.totalLatePaymentCount || 0,
      creditUsage: report.totalCreditCardUtilization || 0,
      creditEnquiries: report.totalSixMonthsEnquiriesCount || 0,
    };

    await Promise.all([
      Event.emit('clevertap:ns_bureau_refresh', {
        ...eventPayload,
        step: CleverTapEventEnum.CT_NOVIO_SCORE_BUREAU_REFRESH,
      }),
      Event.emit('mixpanel:ns_bureau_refresh', {
        ...eventPayload,
        step: MixPanelEventsEnum.MP_NOVIO_SCORE_BUREAU_REFRESH,
      }),
    ]);
  }
}

export default new BureauReportQueue();
