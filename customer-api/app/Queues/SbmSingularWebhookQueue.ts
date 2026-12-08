import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import SbmSingularWebhookLog, { SbmSingularWebhookPayloadType } from 'App/Models/SbmSingularWebhookLog';
import CredilioApiService from 'App/Libraries/CredilioApi';
import SbmSingularAttributionHistory from 'App/Models/SbmSingularAttributionHistory';
import { SingularCustomerTypeEnum } from 'Contracts/enums/Customer';
import CustomerDevice from 'App/Models/CustomerDevice';
import { AttributionSourceEnum } from 'Contracts/enums/AppsFlyer';

export type SbmSingularWebhookQueueOptions = {
  payload: SbmSingularWebhookPayloadType;
};

type SbmSingularWebhookQueuePayloadType = { sbmSingularWebhookLogId: number };

class SbmSingularWebhookQueue extends BaseKafkaQueue<SbmSingularWebhookQueuePayloadType> {
  protected async storeError(
    { sbmSingularWebhookLogId }: SbmSingularWebhookQueuePayloadType,
    error: string,
  ): Promise<void> {
    await SbmSingularWebhookLog.validateUpdate(sbmSingularWebhookLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: error,
    });
  }

  public async send(options: SbmSingularWebhookQueueOptions): Promise<void> {
    const sbmSingularWebhookLog = await SbmSingularWebhookLog.validateCreate(options);
    try {
      await this.add({ sbmSingularWebhookLogId: sbmSingularWebhookLog.id });
    } catch (error) {
      await this.storeError(
        { sbmSingularWebhookLogId: sbmSingularWebhookLog.id },
        Utils.collectionToString(error.messages || error.message || error),
      );
    }
  }

  public async retry({ sbmSingularWebhookLogId }: SbmSingularWebhookQueuePayloadType): Promise<void> {
    try {
      await this.add({ sbmSingularWebhookLogId });
    } catch (error) {
      await this.storeError(
        { sbmSingularWebhookLogId },
        Utils.collectionToString(error.messages || error.message || error),
      );
    }
  }

  public async process({ sbmSingularWebhookLogId }: SbmSingularWebhookQueuePayloadType): Promise<boolean> {
    const sbmSingularWebhookLog = await SbmSingularWebhookLog.findOneBy({ id: sbmSingularWebhookLogId });
    if (!sbmSingularWebhookLog) {
      return false;
    }

    try {
      const sbmSingularWebhookLogPayload = sbmSingularWebhookLog.payload as SbmSingularWebhookPayloadType;
      const userId = sbmSingularWebhookLogPayload.user_id;
      const network = sbmSingularWebhookLogPayload.network?.toString()?.trim();
      const campaign =
        sbmSingularWebhookLogPayload.utm_campaign?.toString()?.trim() ??
        sbmSingularWebhookLogPayload.campaign?.toString()?.trim();

      const customerCode = userId;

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

      const sbmSingularAttributionData = await SbmSingularAttributionHistory.query()
        .where({ customerId: customer.id })
        .orderBy('assignmentDate', 'desc')
        .first();

      let isSameAttributionSource = false;

      const incomingCampaign = Utils.extractOrganizationCode(campaign);
      const incomingNetwork = Utils.extractOrganizationCode(network);
      const organizationCode = incomingCampaign ?? incomingNetwork;

      const customerHasAttribution = customer.utmSource || customer.utmCampaign;

      const canUpdateUtmFields = Utils.canUpdateUtmFields({
        utmSource: customer.utmSource,
        utmCampaign: customer.utmCampaign,
      });

      if (customerHasAttribution) {
        const customerAttributionHistory = await SbmSingularAttributionHistory.query()
          .where({ customerId: customer.id })
          .orderBy(SbmSingularAttributionHistory.columnName('createdAt'), 'desc')
          .first();

        if (customerAttributionHistory) {
          const previousAttribution = new Set(
            [customerAttributionHistory.utmCampaign, customerAttributionHistory.utmSource].filter(Boolean),
          );
          const currentAttribution = [campaign, network].filter(Boolean) as string[];

          isSameAttributionSource = currentAttribution.some((attribution) => previousAttribution.has(attribution));

          if (!isSameAttributionSource) {
            isSameAttributionSource = customer.utmSource === network && customer.utmCampaign === campaign;

            if (isSameAttributionSource) {
              await SbmSingularAttributionHistory.validateCreate({
                customerId: customer.id,
                utmSource: network,
                utmCampaign: campaign,
                assignmentDate: customerAttributionHistory.assignmentDate,
                source: AttributionSourceEnum.SINGULAR,
              });
            }
          }

          if (!isSameAttributionSource) {
            const meta = Object.assign({}, customer.meta, {
              sbmSingularCustomerType: SingularCustomerTypeEnum.ETB,
              attributionSource: AttributionSourceEnum.SINGULAR,
            });
            await Customer.validateUpdate(customer.id, { meta });
          }
        }
      }

      const appInstallWebhookLog = await this.getAppInstallWebhookLog({
        customer,
        campaign,
        network,
        lastAttributionDate: sbmSingularAttributionData?.createdAt,
      });

      await this.addOrUpdateAttribution({
        payload: sbmSingularWebhookLogPayload,
        customer,
        assignmentDate: appInstallWebhookLog ? appInstallWebhookLog.createdAt : sbmSingularWebhookLog.createdAt,
        organizationCode,
        canUpdateUtmFields,
        isSameAttributionSource,
      });

      await SbmSingularWebhookLog.validateUpdate(sbmSingularWebhookLog.id, {
        customerCode,
        processed: true,
        processedAt: DateTime.local(),
        error: false,
      });

      return true;
    } catch (error) {
      await this.storeError(
        { sbmSingularWebhookLogId: sbmSingularWebhookLog.id },
        Utils.collectionToString(error.messages || error.message || error),
      );
      return false;
    }
  }

  private async getAppInstallWebhookLog({
    customer,
    campaign,
    network,
    lastAttributionDate,
  }: {
    customer: Customer;
    campaign?: string;
    network?: string;
    lastAttributionDate?: DateTime;
  }): Promise<SbmSingularWebhookLog | null> {
    const customerDevice = await CustomerDevice.findOneBy({ customerId: customer.id });

    return SbmSingularWebhookLog.query()
      .where((whereQuery) => {
        whereQuery.orWhereRaw(`payload ->> 'user_id' = '${customer.code}'`);
        if (customerDevice?.deviceId) {
          whereQuery.orWhereRaw(`payload ->> 'idfv' = '${customerDevice?.deviceId}'`);
        }
        if (customerDevice?.androidSetId) {
          whereQuery.orWhereRaw(`payload ->> 'asid' = '${customerDevice?.androidSetId}'`);
        }
        if (customerDevice?.androidAdvId) {
          whereQuery.orWhereRaw(`payload ->> 'aifa' = '${customerDevice?.androidAdvId}'`);
        }
        if (customer.meta?.webDeviceId) {
          whereQuery.orWhereRaw(`payload ->> 'sdid' = '${customer.meta?.webDeviceId}'`);
        }
      })
      .if(campaign, (ifQuery) => {
        ifQuery.where((whereQuery) => {
          whereQuery.orWhereRaw(`payload ->> 'campaign' = '${campaign}'`);
          whereQuery.orWhereRaw(`payload ->> 'utm_campaign' = '${campaign}'`);
        });
      })
      .if(network, (ifQuery) => {
        ifQuery.whereRaw(`payload ->> 'network' = '${network}'`);
      })
      .if(lastAttributionDate, (ifQuery) => {
        ifQuery.where('createdAt', '>', lastAttributionDate?.toISO() as string);
      })
      .andWhereRaw(`payload ->> 'event_name' = '__START__'`)
      .orderBy('createdAt', 'desc')
      .first();
  }

  public async addOrUpdateAttribution({
    payload,
    customer,
    assignmentDate,
    organizationCode,
    canUpdateUtmFields,
    isSameAttributionSource,
  }: {
    payload: SbmSingularWebhookPayloadType;
    customer: Customer;
    assignmentDate: DateTime;
    organizationCode?: string;
    canUpdateUtmFields: boolean;
    isSameAttributionSource: boolean;
  }): Promise<void> {
    const utmSource = payload.network;
    const utmCampaign = payload.utm_campaign || payload.campaign;
    const utmMeta = {
      trackerName: payload.tracker_name?.toString(),
      campaignName: payload.tracker_campaign_name?.toString(),
      subCampaignId: payload?.tracker_sub_campaign_id?.toString(),
      subCampaignName: payload.tracker_sub_campaign_name?.toString(),
      publisherId: payload?.tracker_publisher_id?.toString(),
      subPulisherId: payload?.tracker_publisher_sub_id?.toString(),
    };

    if (!isSameAttributionSource) {
      if (canUpdateUtmFields) {
        const updatedCustomer = await Customer.findOneBy({ id: customer.id });
        if (updatedCustomer) {
          const meta = Object.assign({}, updatedCustomer.meta, {
            utm: utmMeta,
            attributionSource: AttributionSourceEnum.SINGULAR,
          });
          await Customer.validateUpdate(customer.id, {
            utmSource,
            utmCampaign,
            meta,
          });
        }
      }
      await SbmSingularAttributionHistory.validateCreate({
        customerId: customer.id,
        utmSource,
        utmCampaign,
        assignmentDate,
        source: AttributionSourceEnum.SINGULAR,
      });
    }

    await customer.load('customerSbmLeadDetails');
    const sbmCredilioLeadId = customer?.customerSbmLeadDetails?.credilioLeadId;

    if (sbmCredilioLeadId) {
      await CredilioApiService.storeUtmDetails(customer.id, {
        applicationId: sbmCredilioLeadId,
        data: { utmCampaign, utmSource, organizationCode },
        meta: utmMeta,
        canUpdateUtmFields,
        isSameAttributionSource,
      });
    }

    await customer.load('customerDcbLeadDetails');
    const dcbCredilioLeadId = customer?.customerDcbLeadDetails?.credilioLeadId;

    if (dcbCredilioLeadId) {
      await CredilioApiService.storeUtmDetails(customer.id, {
        applicationId: dcbCredilioLeadId,
        data: { utmCampaign, utmSource, organizationCode },
        meta: utmMeta,
        canUpdateUtmFields,
        isSameAttributionSource,
      });
    }
  }
}

export default new SbmSingularWebhookQueue();
