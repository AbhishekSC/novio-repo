import Event from '@ioc:Adonis/Core/Event';
import { DateTime } from 'luxon';
import Customer from 'App/Models/Customer';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';
import AppsFlyerAttributionHistory from 'App/Models/AppsFlyerAttributionHistory';
import { AttributionSourceEnum } from 'Contracts/enums/AppsFlyer';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { LenderEnum } from 'Contracts/enums/Lender';
import { CredilioGildStatusEnum } from 'Contracts/enums/SbmSpense';
import { DcbCustomerStatusEnum } from 'Contracts/enums/DcbSpense';
import { YesCustomerStatusEnum } from 'Contracts/enums/YesBankEnum';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import CreditCardLeadService from './CreditCardLeadService';
import { LeadAttributionType } from 'Contracts/types/Customer';

export type UpdateLeadReassignmentPayloadType = {
  customerLeadId: number;
  lenderId: LenderEnum;
  advisorCode?: string;
  assignedAdvisor?: string;
  channelName?: string;
  organizationName?: string;
  organizationCode?: string;
};

class AdvisorReassignmentService {
  private async sbmLeadReassignment(payload: UpdateLeadReassignmentPayloadType): Promise<void> {
    const sbmDetail = await SbmCustomerDetail.findOneBy({ credilioLeadId: payload.customerLeadId });
    const customerId = sbmDetail?.customerId;
    const customer = await Customer.find(customerId);
    if (!customer) {
      throw new Error(`Customer not found for customerId: ${customerId}`);
    }
    const customerMeta = Object.assign({}, customer.meta, {
      attributionSource: AttributionSourceEnum.CREDILIO,
    });

    await Customer.validateUpdate(customer.id, {
      meta: customerMeta,
    });

    await CreditCardLeadService.updateLeadTrackingMeta('sbm', customer.id, payload);

    await AppsFlyerAttributionHistory.create({
      customerId: customer.id,
      lenderId: payload.lenderId,
      utmSource: payload.organizationCode ?? '',
      utmCampaign: payload.organizationCode ?? '',
      referrer: payload.assignedAdvisor ?? '',
      assignmentDate: DateTime.now(),
      source: AttributionSourceEnum.CREDILIO,
    });

    if (sbmDetail) {
      const isLeadActive = ![
        CredilioGildStatusEnum.CARD_ISSUED,
        CredilioGildStatusEnum.APPLICATION_REJECTED,
        CredilioGildStatusEnum.LEAD_EXPIRED,
      ].includes(sbmDetail.status);

      const attributionSnapshot: LeadAttributionType = {
        utmSource: payload.organizationCode ?? undefined,
        utmCampaign: payload.organizationCode ?? undefined,
        organizationCode: payload.organizationCode ?? undefined,
        referrer: customer.referrer ?? undefined,
        attributionSource: AttributionSourceEnum.CREDILIO,
        assignmentDate: DateTime.now().toISO(),
      };
      await sbmDetail.refresh();
      await SbmCustomerDetail.validateUpdate(sbmDetail.id, {
        meta: Object.assign(
          {},
          sbmDetail.meta,
          isLeadActive
            ? {
                leadAttributions: {
                  ...attributionSnapshot,
                  assignmentDate: attributionSnapshot.assignmentDate ?? DateTime.now().toISO(),
                },
              }
            : {},
        ),
      });
    }

    await this.emitAdvisorReassignmentEvent(
      payload,
      customer.id,
      CleverTapEventEnum.SBM_ORG_ATTRIBUTION_REASSIGNMENT,
      MixPanelEventsEnum.SBM_ORG_ATTRIBUTION_REASSIGNMENT,
    );
  }

  private async dcbLeadReassignment(payload: UpdateLeadReassignmentPayloadType): Promise<void> {
    const dcbDetail = await DcbCustomerDetail.findOneBy({ credilioLeadId: payload.customerLeadId });
    const customerId = dcbDetail?.customerId;
    const customer = await Customer.find(customerId);
    if (!customer) {
      throw new Error(`Customer not found for customerId: ${customerId}`);
    }
    const customerMeta = Object.assign({}, customer.meta, {
      attributionSource: AttributionSourceEnum.CREDILIO,
    });

    await Customer.validateUpdate(customer.id, {
      meta: customerMeta,
    });

    await CreditCardLeadService.updateLeadTrackingMeta('dcb', customer.id, payload);

    await AppsFlyerAttributionHistory.create({
      customerId: customer.id,
      lenderId: payload.lenderId,
      utmSource: payload.organizationCode ?? '',
      utmCampaign: payload.organizationCode ?? '',
      referrer: payload.assignedAdvisor ?? '',
      assignmentDate: DateTime.now(),
      source: AttributionSourceEnum.CREDILIO,
    });

    if (dcbDetail) {
      const isLeadActive = ![
        DcbCustomerStatusEnum.CARD_ISSUED,
        DcbCustomerStatusEnum.APPLICATION_REJECTED,
        DcbCustomerStatusEnum.LEAD_EXPIRED,
      ].includes(dcbDetail.status);

      const attributionSnapshot: LeadAttributionType = {
        utmSource: payload.organizationCode ?? undefined,
        utmCampaign: payload.organizationCode ?? undefined,
        organizationCode: payload.organizationCode ?? undefined,
        referrer: customer.referrer ?? undefined,
        attributionSource: AttributionSourceEnum.CREDILIO,
        assignmentDate: DateTime.now().toISO(),
      };
      await dcbDetail.refresh();
      await DcbCustomerDetail.validateUpdate(dcbDetail.id, {
        meta: Object.assign(
          {},
          dcbDetail.meta,
          isLeadActive
            ? {
                leadAttributions: {
                  ...attributionSnapshot,
                  assignmentDate: attributionSnapshot.assignmentDate ?? DateTime.now().toISO(),
                },
              }
            : {},
        ),
      });
    }

    await this.emitAdvisorReassignmentEvent(
      payload,
      customer.id,
      CleverTapEventEnum.DCB_ORG_ATTRIBUTION_REASSIGNMENT,
      MixPanelEventsEnum.DCB_ORG_ATTRIBUTION_REASSIGNMENT,
    );
  }

  private async yesBankLeadReassignment(payload: UpdateLeadReassignmentPayloadType): Promise<void> {
    const yesDetail = await YesBankCustomerDetail.findOneBy({ credilioLeadId: payload.customerLeadId });
    const customerId = yesDetail?.customerId;
    const customer = await Customer.find(customerId);
    if (!customer) {
      throw new Error(`Customer not found for customerId: ${customerId}`);
    }
    const customerMeta = Object.assign({}, customer.meta, {
      attributionSource: AttributionSourceEnum.CREDILIO,
    });

    await Customer.validateUpdate(customer.id, {
      meta: customerMeta,
    });

    await CreditCardLeadService.updateLeadTrackingMeta('yesbank', customer.id, payload);

    await AppsFlyerAttributionHistory.create({
      customerId: customer.id,
      lenderId: payload.lenderId,
      utmSource: payload.organizationCode ?? '',
      utmCampaign: payload.organizationCode ?? '',
      referrer: payload.assignedAdvisor ?? '',
      assignmentDate: DateTime.now(),
      source: AttributionSourceEnum.CREDILIO,
    });

    if (yesDetail) {
      const isLeadActive = ![
        YesCustomerStatusEnum.CARD_ISSUED,
        YesCustomerStatusEnum.REJECTED,
        YesCustomerStatusEnum.LEAD_EXPIRED,
      ].includes(yesDetail.status);

      const attributionSnapshot: LeadAttributionType = {
        utmSource: payload.organizationCode ?? undefined,
        utmCampaign: payload.organizationCode ?? undefined,
        organizationCode: payload.organizationCode ?? undefined,
        referrer: customer.referrer ?? undefined,
        attributionSource: AttributionSourceEnum.CREDILIO,
        assignmentDate: DateTime.now().toISO(),
      };
      await yesDetail.refresh();
      await YesBankCustomerDetail.validateUpdate(yesDetail.id, {
        meta: Object.assign(
          {},
          yesDetail.meta,
          isLeadActive
            ? {
                leadAttributions: {
                  ...attributionSnapshot,
                  assignmentDate: attributionSnapshot.assignmentDate ?? DateTime.now().toISO(),
                },
              }
            : {},
        ),
      });
    }

    await this.emitAdvisorReassignmentEvent(
      payload,
      customer.id,
      CleverTapEventEnum.YES_BANK_ORG_ATTRIBUTION_REASSIGNMENT,
      MixPanelEventsEnum.YES_BANK_ORG_ATTRIBUTION_REASSIGNMENT,
    );
  }

  private async iobLeadReassignment(payload: UpdateLeadReassignmentPayloadType): Promise<void> {
    const iobDetail = await IobCustomerDetail.findOneBy({ credilioLeadId: payload.customerLeadId });
    const customerId = iobDetail?.customerId;
    const customer = await Customer.find(customerId);
    if (!customer) {
      throw new Error(`Customer not found for customerId: ${customerId}`);
    }
    const customerMeta = Object.assign({}, customer.meta, {
      attributionSource: AttributionSourceEnum.CREDILIO,
    });

    await Customer.validateUpdate(customer.id, {
      meta: customerMeta,
    });

    await CreditCardLeadService.updateLeadTrackingMeta('iob', customer.id, payload);

    await AppsFlyerAttributionHistory.create({
      customerId: customer.id,
      lenderId: payload.lenderId,
      utmSource: payload.organizationCode ?? '',
      utmCampaign: payload.organizationCode ?? '',
      referrer: payload.assignedAdvisor ?? '',
      assignmentDate: DateTime.now(),
      source: AttributionSourceEnum.CREDILIO,
    });

    await this.emitAdvisorReassignmentEvent(
      payload,
      customer.id,
      CleverTapEventEnum.IOB_ORG_ATTRIBUTION_REASSIGNMENT,
      MixPanelEventsEnum.IOB_ORG_ATTRIBUTION_REASSIGNMENT,
    );
  }

  private async emitAdvisorReassignmentEvent(
    payload: UpdateLeadReassignmentPayloadType,
    customerId: number,
    cleverTapEvent: CleverTapEventEnum,
    mixPanelEvent: MixPanelEventsEnum,
  ): Promise<void> {
    const eventPayload = {
      customerId: customerId,
      assignedAdvisor: payload.assignedAdvisor,
      organizationName: payload.organizationName,
      channelName: payload.channelName,
      organizationCode: payload.organizationCode,
      utmSource: payload.organizationCode,
      utmCampaign: payload.organizationCode,
      lenderId: payload.lenderId,
    };

    Event.emit('clevertap:advisor_reassigned', {
      ...eventPayload,
      step: cleverTapEvent,
    });
    Event.emit('mixpanel:advisor_reassigned', {
      ...eventPayload,
      step: mixPanelEvent,
    });
  }

  public async updateLeadReassignment(payload: UpdateLeadReassignmentPayloadType): Promise<{ success: boolean }> {
    try {
      if (payload.lenderId === LenderEnum.CREDILIO_GILD) {
        await this.sbmLeadReassignment(payload);
      } else if (payload.lenderId === LenderEnum.DCB_NOVIO) {
        await this.dcbLeadReassignment(payload);
      } else if (payload.lenderId === LenderEnum.YES_NOVIO) {
        await this.yesBankLeadReassignment(payload);
      } else if (payload.lenderId === LenderEnum.IOB_NOVIO) {
        await this.iobLeadReassignment(payload);
      } else {
        throw new Error('User is not associated with SBM, DCB, YES Bank or IOB');
      }

      return { success: true };
    } catch (error) {
      throw new Error(`Failed to update lead reassignment: ${error.message}`);
    }
  }
}

export default new AdvisorReassignmentService();
