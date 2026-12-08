import AppsFlyerWebhookLog from 'App/Models/AppsFlyerWebhookLog';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import { DateTime } from 'luxon';
import Utils from 'App/Utils/Utils';
import Customer from 'App/Models/Customer';
import AppsFlyerAttributionHistory from 'App/Models/AppsFlyerAttributionHistory';
import { AppsFlyerCustomerTypeEnum } from 'Contracts/enums/Customer';
import CredilioApiService from 'App/Libraries/CredilioApi';
import { AttributionSourceEnum } from 'Contracts/enums/AppsFlyer';
import { AppsFlyerEventEnum } from 'App/Libraries/AppsFlyer/contract/enums';
import CleverTapQueue from './CleverTapQueue';
import MixPanelQueue from './MixPanelQueue';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { CredilioGildStatusEnum, CustomerLeadSourceTypeEnum } from 'Contracts/enums/SbmSpense';
import { DcbCustomerStatusEnum } from 'Contracts/enums/DcbSpense';
import { YesCustomerStatusEnum } from 'Contracts/enums/YesBankEnum';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';
import IobHelper from 'App/Libraries/Lenders/IOB/IobHelper';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';
import { IobStatusEnum } from 'Contracts/enums/Iob';
import { UtmType, LeadAttributionType } from 'Contracts/types/Customer';

export type AppsFlyerWebhookQueueOptions = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  payload: Record<string, any>;
};

type AppsFlyerWebhookQueuePayloadType = { appsFlyerWebhookLogId: number };
class AppsFlyerWebhookQueue extends BaseKafkaQueue<AppsFlyerWebhookQueuePayloadType> {
  protected async storeError(
    { appsFlyerWebhookLogId }: AppsFlyerWebhookQueuePayloadType,
    error: string,
  ): Promise<void> {
    MonitoringService.logMetric({
      code: MonitoringCode.APPS_FLYER_WEBHOOK,
      status: 'error',
      error: { message: error },
    });

    await AppsFlyerWebhookLog.validateUpdate(appsFlyerWebhookLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: error,
    });
  }

  public async send(appsFlyerWebhookLog: AppsFlyerWebhookLog): Promise<void> {
    try {
      await this.add({ appsFlyerWebhookLogId: appsFlyerWebhookLog.id });
    } catch (error) {
      await this.storeError(
        { appsFlyerWebhookLogId: appsFlyerWebhookLog.id },
        Utils.collectionToString(error.messages || error.message || error),
      );
    }
  }

  public async retry({ appsFlyerWebhookLogId }: AppsFlyerWebhookQueuePayloadType): Promise<void> {
    try {
      await this.add({ appsFlyerWebhookLogId });
    } catch (error) {
      await this.storeError(
        { appsFlyerWebhookLogId },
        Utils.collectionToString(error.messages || error.message || error),
      );
    }
  }

  public async process({ appsFlyerWebhookLogId }: AppsFlyerWebhookQueuePayloadType): Promise<boolean> {
    const appsFlyerWebhookLog = await AppsFlyerWebhookLog.findOneBy({ id: appsFlyerWebhookLogId });
    if (!appsFlyerWebhookLog) {
      return false;
    }

    MonitoringService.logMetric({
      code: MonitoringCode.APPS_FLYER_WEBHOOK,
      status: 'success',
      payload: appsFlyerWebhookLog.payload,
    });

    try {
      const appsFlyerWebhookLogPayload = appsFlyerWebhookLog.payload as Record<string, string>;
      const customerCode = appsFlyerWebhookLogPayload.customer_user_id;
      const network =
        appsFlyerWebhookLogPayload.media_source?.toString()?.trim() ??
        appsFlyerWebhookLogPayload.event_source?.toString()?.trim() ??
        appsFlyerWebhookLogPayload.partner?.toString()?.trim();

      const campaign =
        appsFlyerWebhookLogPayload.campaign?.toString()?.trim() ??
        appsFlyerWebhookLogPayload.campaign_id?.toString()?.trim() ??
        appsFlyerWebhookLogPayload.campaign_type?.toString()?.trim() ??
        appsFlyerWebhookLogPayload.site_id?.toString()?.trim() ??
        appsFlyerWebhookLogPayload.channel?.toString()?.trim();

      const lenderId = appsFlyerWebhookLog.lenderId;

      if (!customerCode) {
        throw 'Customer identity not found';
      }

      if (!network && !campaign) {
        throw 'Attribution details not found';
      }

      const customer = await Customer.findOneBy({ code: customerCode });
      if (!customer) {
        throw 'Customer not found';
      }

      let isSameAttributionSource = false;

      const incomingCampaign = Utils.extractOrganizationCode(campaign);
      const incomingNetwork = Utils.extractOrganizationCode(network);
      const organizationCode = incomingCampaign ?? incomingNetwork;

      const customerHasAttribution = customer.utmSource || customer.utmCampaign;

      let canUpdateUtmFields = Utils.canUpdateUtmFields({
        utmSource: customer.utmSource,
        utmCampaign: customer.utmCampaign,
      });

      const last30DaysStart = DateTime.now().minus({ days: 30 }).toJSDate();

      const appsFlyerAttribution = await AppsFlyerAttributionHistory.query()
        .where('customerId', customer.id)
        .where('assignmentDate', '>=', last30DaysStart)
        .orderBy('assignmentDate', 'asc')
        .first();

      if (!canUpdateUtmFields && !appsFlyerAttribution) {
        canUpdateUtmFields = true;
      }

      if (customerHasAttribution) {
        const previousAttribution = new Set([customer.utmCampaign, customer.utmSource].filter(Boolean));
        const currentAttribution = [campaign, network].filter(Boolean) as string[];

        isSameAttributionSource = currentAttribution.some((attribution) => previousAttribution.has(attribution));

        if (!isSameAttributionSource) {
          isSameAttributionSource = customer.utmSource === network && customer.utmCampaign === campaign;
        }

        if (!isSameAttributionSource) {
          const meta = Object.assign({}, customer.meta, {
            sbmAppsFlyerCustomerType: AppsFlyerCustomerTypeEnum.ETB,
            attributionSource: AttributionSourceEnum.APPS_FLYER,
          });
          await Customer.validateUpdate(customer.id, { meta });
        }
      }

      await this.addOrUpdateAttribution({
        customer,
        assignmentDate: appsFlyerWebhookLog.createdAt,
        organizationCode,
        canUpdateUtmFields,
        isSameAttributionSource,
        utmSource: network,
        utmCampaign: campaign,
        utmMeta: {
          eventSource: appsFlyerWebhookLogPayload.event_source,
          partner: appsFlyerWebhookLogPayload.partner,
          mediaSource: appsFlyerWebhookLogPayload.media_source,
          channel: appsFlyerWebhookLogPayload.channel,
          campaignId: appsFlyerWebhookLogPayload.campaign_id,
          campaignType: appsFlyerWebhookLogPayload.campaign_type,
          siteId: appsFlyerWebhookLogPayload.site_id,
          campaign: appsFlyerWebhookLogPayload.campaign,
        },
        eventName: appsFlyerWebhookLogPayload.event_name,
        appsFlyerPayload: appsFlyerWebhookLogPayload,
      });

      await AppsFlyerWebhookLog.validateUpdate(appsFlyerWebhookLog.id, {
        customerId: customer.id,
        lenderId,
        processed: true,
        processedAt: DateTime.local(),
        error: false,
      });

      return true;
    } catch (error) {
      await this.storeError(
        { appsFlyerWebhookLogId: appsFlyerWebhookLog.id },
        Utils.collectionToString(error.messages || error.message || error),
      );
      return false;
    }
  }

  public async addOrUpdateAttribution({
    customer,
    assignmentDate,
    organizationCode,
    canUpdateUtmFields,
    isSameAttributionSource,
    utmSource,
    utmCampaign,
    utmMeta,
    eventName,
    appsFlyerPayload,
  }: {
    customer: Customer;
    assignmentDate: DateTime;
    organizationCode?: string;
    canUpdateUtmFields: boolean;
    isSameAttributionSource: boolean;
    utmSource: string;
    utmCampaign: string;
    utmMeta: Partial<UtmType>;
    eventName?: string;
    appsFlyerPayload: Record<string, string>;
  }): Promise<void> {
    // Build AppsFlyer attribution data from payload
    const appsFlyerData: Partial<{
      afAd: string;
      afCId: string;
      afAdId: string;
      afAdset: string;
      campaign: string;
      afChannel: string;
      afAdsetId: string;
      mediaSource: string;
      campaignType: string;
      advertisingId: string;
      isRetargeting: boolean;
      lastUpdatedAt: string;
    }> = {
      lastUpdatedAt: DateTime.now().toISO(),
    };

    if (appsFlyerPayload.af_ad) {
      appsFlyerData.afAd = appsFlyerPayload.af_ad;
    }
    if (appsFlyerPayload.af_c_id) {
      appsFlyerData.afCId = appsFlyerPayload.af_c_id;
    }
    if (appsFlyerPayload.af_ad_id) {
      appsFlyerData.afAdId = appsFlyerPayload.af_ad_id;
    }
    if (appsFlyerPayload.af_adset) {
      appsFlyerData.afAdset = appsFlyerPayload.af_adset;
    }
    if (appsFlyerPayload.campaign) {
      appsFlyerData.campaign = appsFlyerPayload.campaign;
    }
    if (appsFlyerPayload.af_channel || appsFlyerPayload.channel) {
      appsFlyerData.afChannel = appsFlyerPayload.af_channel || appsFlyerPayload.channel;
    }
    if (appsFlyerPayload.af_adset_id) {
      appsFlyerData.afAdsetId = appsFlyerPayload.af_adset_id;
    }
    if (appsFlyerPayload.media_source) {
      appsFlyerData.mediaSource = appsFlyerPayload.media_source;
    }
    if (appsFlyerPayload.campaign_type) {
      appsFlyerData.campaignType = appsFlyerPayload.campaign_type;
    }
    if (appsFlyerPayload.advertising_id) {
      appsFlyerData.advertisingId = appsFlyerPayload.advertising_id;
    }
    if (appsFlyerPayload.is_retargeting) {
      appsFlyerData.isRetargeting =
        appsFlyerPayload.is_retargeting === 'true' || appsFlyerPayload.is_retargeting === '1';
    }

    // Handle UTM fields and attribution history for new attribution sources
    if (!isSameAttributionSource) {
      if (canUpdateUtmFields) {
        const updatedCustomer = await Customer.findOneBy({ id: customer.id });
        if (updatedCustomer) {
          const meta = Object.assign({}, updatedCustomer.meta, {
            utm: utmMeta,
            attributionSource: AttributionSourceEnum.APPS_FLYER,
          });
          await Customer.validateUpdate(customer.id, {
            utmSource,
            utmCampaign,
            meta,
          });
        }
      }
      await AppsFlyerAttributionHistory.validateCreate({
        customerId: customer.id,
        utmSource,
        utmCampaign,
        assignmentDate,
        source: AttributionSourceEnum.APPS_FLYER,
      });
    }

    // Always update AppsFlyer attribution meta
    await this.updateAppsFlyerMeta(customer, appsFlyerData);

    const attributionSnapshot: LeadAttributionType = {
      utmSource,
      utmCampaign,
      organizationCode,
      attributionSource: AttributionSourceEnum.APPS_FLYER,
      referrer: customer.referrer,
      assignmentDate: assignmentDate.toISO() ?? undefined,
      utm: { ...customer.meta?.utm, ...utmMeta, ...appsFlyerData },
    };

    let isSbmOrgReassignment = false;
    let isDcbOrgReassignment = false;
    let isYesBankOrgReassignment = false;
    let isIobOrgReassignment = false;
    let hasActiveLead = false;

    await customer.load('customerSbmLeadDetails');
    const sbmLeadDetail = customer.customerSbmLeadDetails;
    const sbmCredilioLeadId = sbmLeadDetail?.credilioLeadId;
    const sbmStatus = sbmLeadDetail?.status;
    const sbmNotInProgressStatuses = [
      CredilioGildStatusEnum.CARD_ISSUED,
      CredilioGildStatusEnum.APPLICATION_REJECTED,
      CredilioGildStatusEnum.LEAD_EXPIRED,
    ];
    if (
      sbmLeadDetail &&
      !sbmLeadDetail.meta?.isSbmVisaUser &&
      sbmCredilioLeadId &&
      !sbmNotInProgressStatuses.includes(sbmStatus)
    ) {
      hasActiveLead = true;
      const storeUtmDetailsResponse = await CredilioApiService.storeUtmDetails(customer.id, {
        applicationId: sbmCredilioLeadId,
        data: { utmCampaign, utmSource, organizationCode },
        meta: { ...utmMeta, ...appsFlyerData },
        canUpdateUtmFields,
        isSameAttributionSource,
      });

      const responseData = storeUtmDetailsResponse?.data;
      isSbmOrgReassignment =
        !!storeUtmDetailsResponse?.success && !!responseData?.isAttributedToNovio && !!responseData?.organizationCode;

      await SbmCustomerDetail.validateUpdate(sbmLeadDetail.id, {
        meta: Object.assign({}, sbmLeadDetail.meta, {
          leadAttributions: { ...attributionSnapshot },
        }),
      });
    }

    await customer.load('customerDcbLeadDetails');
    const dcbLeadDetail = customer.customerDcbLeadDetails;
    const dcbCredilioLeadId = dcbLeadDetail?.credilioLeadId;
    const dcbStatus = dcbLeadDetail?.status;
    const dcbNotInProgressStatuses = [
      DcbCustomerStatusEnum.CARD_ISSUED,
      DcbCustomerStatusEnum.APPLICATION_REJECTED,
      DcbCustomerStatusEnum.LEAD_EXPIRED,
    ];
    if (dcbLeadDetail && dcbCredilioLeadId && !dcbNotInProgressStatuses.includes(dcbStatus)) {
      hasActiveLead = true;
      const storeUtmDetailsResponse = await CredilioApiService.storeUtmDetails(customer.id, {
        applicationId: dcbCredilioLeadId,
        data: { utmCampaign, utmSource, organizationCode },
        meta: { ...utmMeta, ...appsFlyerData },
        canUpdateUtmFields,
        isSameAttributionSource,
      });

      const responseData = storeUtmDetailsResponse?.data;
      isDcbOrgReassignment =
        !!storeUtmDetailsResponse?.success && !!responseData?.isAttributedToNovio && !!responseData?.organizationCode;

      await DcbCustomerDetail.validateUpdate(dcbLeadDetail.id, {
        meta: Object.assign({}, dcbLeadDetail.meta, {
          leadAttributions: { ...attributionSnapshot },
        }),
      });
    }

    await customer.load('customerYesBankLeadDetails');
    const yesBankLeadDetail = customer.customerYesBankLeadDetails;
    const yesBankCredilioLeadId = yesBankLeadDetail?.credilioLeadId;
    const yesBankStatus = yesBankLeadDetail?.status;
    const yesNotInProgressStatuses = [
      YesCustomerStatusEnum.CARD_ISSUED,
      YesCustomerStatusEnum.REJECTED,
      YesCustomerStatusEnum.LEAD_EXPIRED,
    ];
    if (yesBankLeadDetail && yesBankCredilioLeadId && !yesNotInProgressStatuses.includes(yesBankStatus)) {
      hasActiveLead = true;
      const storeUtmDetailsResponse = await CredilioApiService.storeUtmDetails(customer.id, {
        applicationId: yesBankCredilioLeadId,
        data: { utmCampaign, utmSource, organizationCode },
        meta: { ...utmMeta, ...appsFlyerData },
        canUpdateUtmFields,
        isSameAttributionSource,
      });

      const responseData = storeUtmDetailsResponse?.data;
      isYesBankOrgReassignment =
        !!storeUtmDetailsResponse?.success && !!responseData?.isAttributedToNovio && !!responseData?.organizationCode;

      await YesBankCustomerDetail.validateUpdate(yesBankLeadDetail.id, {
        meta: Object.assign({}, yesBankLeadDetail.meta, {
          leadAttributions: { ...attributionSnapshot },
        }),
      });
    }

    const iobCustomerDetail = await IobCustomerDetail.findOneBy({ customerId: customer.id });
    const iobCredilioLeadId = iobCustomerDetail?.credilioLeadId;
    const iobNotInProgressStatuses = [
      IobStatusEnum.CARD_ISSUED,
      IobStatusEnum.APPLICATION_REJECTED,
      IobStatusEnum.LEAD_EXPIRED,
    ];
    if (iobCredilioLeadId && !iobNotInProgressStatuses.includes(iobCustomerDetail?.status as IobStatusEnum)) {
      hasActiveLead = true;
      const storeUtmDetailsResponse = await CredilioApiService.storeUtmDetails(customer.id, {
        applicationId: iobCredilioLeadId,
        data: { utmCampaign, utmSource, organizationCode },
        meta: { ...utmMeta, ...appsFlyerData },
        canUpdateUtmFields,
        isSameAttributionSource,
      });

      const responseData = storeUtmDetailsResponse?.data;
      isIobOrgReassignment =
        !!storeUtmDetailsResponse?.success && !!responseData?.isAttributedToNovio && !!responseData?.organizationCode;

      const iobMergedMeta = Object.assign({}, iobCustomerDetail.meta, {
        leadAttributions: { ...attributionSnapshot },
      });
      await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
        meta: iobMergedMeta,
      });
      await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
        meta: IobHelper.buildNovioMeta(iobMergedMeta),
      });
    }

    if (isSbmOrgReassignment || isDcbOrgReassignment || isYesBankOrgReassignment || isIobOrgReassignment) {
      const organizationDetailResponse = await CredilioApiService.getOrganizationDetails(customer.id, {
        organizationCode,
        utmSource,
      });
      if (organizationDetailResponse.success) {
        const orgEventParams = {
          customerId: customer.id,
          organizationName: organizationDetailResponse.data?.organizationName,
          channelName: organizationDetailResponse.data?.channelName,
          sourceType: customer.meta?.sourceType as CustomerLeadSourceTypeEnum,
          assignedAdvisor: organizationDetailResponse.data?.assignedAdvisor,
        };

        if (isSbmOrgReassignment) {
          await CleverTapQueue.send({
            ...orgEventParams,
            step: CleverTapEventEnum.SBM_ORG_ATTRIBUTION_REASSIGNMENT,
          });
          await MixPanelQueue.send({ ...orgEventParams, step: MixPanelEventsEnum.SBM_ORG_ATTRIBUTION_REASSIGNMENT });
        }
        if (isDcbOrgReassignment) {
          await CleverTapQueue.send({
            ...orgEventParams,
            step: CleverTapEventEnum.DCB_ORG_ATTRIBUTION_REASSIGNMENT,
          });
          await MixPanelQueue.send({ ...orgEventParams, step: MixPanelEventsEnum.DCB_ORG_ATTRIBUTION_REASSIGNMENT });
        }
        if (isYesBankOrgReassignment) {
          await CleverTapQueue.send({
            ...orgEventParams,
            step: CleverTapEventEnum.YES_BANK_ORG_ATTRIBUTION_REASSIGNMENT,
          });
          await MixPanelQueue.send({
            ...orgEventParams,
            step: MixPanelEventsEnum.YES_BANK_ORG_ATTRIBUTION_REASSIGNMENT,
          });
        }
        if (isIobOrgReassignment) {
          await CleverTapQueue.send({
            ...orgEventParams,
            step: CleverTapEventEnum.IOB_ORG_ATTRIBUTION_REASSIGNMENT,
          });
          await MixPanelQueue.send({
            ...orgEventParams,
            step: MixPanelEventsEnum.IOB_ORG_ATTRIBUTION_REASSIGNMENT,
          });
        }
      }
    }

    if (eventName === AppsFlyerEventEnum.APF_CUSTOMER_REGISTRATION_COMPLETE && !hasActiveLead) {
      const organizationDetailResponse = await CredilioApiService.getOrganizationDetails(customer.id, {
        organizationCode,
        utmSource,
      });
      if (organizationDetailResponse.success) {
        await CleverTapQueue.send({
          customerId: customer.id,
          step: CleverTapEventEnum.ORG_ATTRIBUTION_PROFILE_DATA,
          organizationName: organizationDetailResponse.data?.organizationName,
          channelName: organizationDetailResponse.data?.channelName,
          sourceType: customer.meta?.sourceType as CustomerLeadSourceTypeEnum,
          assignedAdvisor: organizationDetailResponse.data?.assignedAdvisor,
        });
        await MixPanelQueue.send({
          customerId: customer.id,
          step: MixPanelEventsEnum.ORG_ATTRIBUTION_PROFILE_DATA,
          organizationName: organizationDetailResponse.data?.organizationName,
          channelName: organizationDetailResponse.data?.channelName,
          sourceType: customer.meta?.sourceType as CustomerLeadSourceTypeEnum,
          assignedAdvisor: organizationDetailResponse.data?.assignedAdvisor,
        });
      }
    }
  }

  private async updateAppsFlyerMeta(
    customer: Customer,
    appsFlyerData: Partial<{
      afAd: string;
      afCId: string;
      afAdId: string;
      afAdset: string;
      campaign: string;
      afChannel: string;
      afAdsetId: string;
      mediaSource: string;
      campaignType: string;
      advertisingId: string;
      isRetargeting: boolean;
      lastUpdatedAt: string;
    }>,
  ): Promise<void> {
    // Refresh customer to get latest data
    await customer.refresh();

    const currentUtm = customer.meta?.utm || {};
    const meta = Object.assign({}, customer.meta, {
      utm: {
        ...currentUtm,
        ...appsFlyerData,
      },
    });
    await Customer.validateUpdate(customer.id, { meta });
  }
}

export default new AppsFlyerWebhookQueue();
