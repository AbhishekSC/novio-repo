import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import Customer from 'App/Models/Customer';
import CustomerEventActionMapping from 'App/Models/CustomerEventActionMapping';
import DcbEventActionMapping from 'App/Models/DcbEventActionMapping';
import SbmEventActionMapping from 'App/Models/SbmEventActionMapping';
import Utils from 'App/Utils/Utils';
import SbmScreenResolver from 'App/Utils/SbmScreenResolver';
import { OfferBannerTargetEnum } from 'Contracts/enums/Banner';
import { CacheDurationEnum, CacheKeyEnum } from 'Contracts/enums/Cache';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { LenderEnum } from 'Contracts/enums/Lender';
import { DcbSpenseDecryptedDataType } from 'Contracts/types/DcbSpense';
import { SpenseDecryptedDataType } from 'Contracts/types/Spense';
import _ from 'lodash';

type EventActionMappingType = SbmEventActionMapping | DcbEventActionMapping;

class EventActionMappingService {
  private async getAll(lenderId: LenderEnum): Promise<EventActionMappingType[]> {
    const cacheKey =
      lenderId === LenderEnum.DCB_NOVIO
        ? CacheKeyEnum.DCB_DROPPED_USER_EVENT_ACTION_MAPPING
        : CacheKeyEnum.SBM_DROPPED_USER_EVENT_ACTION_MAPPING;

    let eventActionMappings = await Cache.viaStorage(Utils.cacheStorage()).get(cacheKey);
    if (!eventActionMappings) {
      if (lenderId === LenderEnum.DCB_NOVIO) {
        eventActionMappings = await DcbEventActionMapping.query();
        eventActionMappings = eventActionMappings.map((row: DcbEventActionMapping) => row.toObject());
      } else {
        eventActionMappings = await SbmEventActionMapping.query();
        eventActionMappings = eventActionMappings.map((row: SbmEventActionMapping) => row.toObject());
      }
      await Cache.viaStorage(Utils.cacheStorage())
        .tags(cacheKey)
        .put(cacheKey, eventActionMappings, CacheDurationEnum.ONE_DAY);
    }
    return eventActionMappings;
  }

  private async getEventActionMapping({
    eventName,
    eventCode,
    eventType,
    eventStatus,
    eventMessage,
    errorReason,
    lenderId,
  }: Partial<{
    eventName: string;
    eventCode: string;
    eventType: string;
    eventStatus: string;
    eventMessage: string;
    errorReason: string;
    lenderId: LenderEnum;
  }>): Promise<EventActionMappingType | null> {
    const mappings = await this.getAll(lenderId || LenderEnum.CREDILIO_GILD);
    const matchedMapping = mappings.find(
      (mapping) =>
        this.isMatchOrIgnored(mapping.eventName, eventName) &&
        this.isMatchOrIgnored(mapping.eventCode, eventCode) &&
        this.isMatchOrIgnored(mapping.eventType, eventType) &&
        this.isMatchOrIgnored(mapping.eventStatus, eventStatus) &&
        this.isMatchOrIgnored(mapping.eventMessage, eventMessage) &&
        this.isMatchOrIgnored(mapping.errorReason, errorReason),
    );

    return matchedMapping || null;
  }

  public async getEventActionMappingByWebhookData({
    response,
    lenderId,
  }: {
    response?: SpenseDecryptedDataType | DcbSpenseDecryptedDataType;
    lenderId: LenderEnum;
  }): Promise<EventActionMappingType | null> {
    if (!response) {
      return null;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const eventData = response?.event?.data as Record<string, any>;
    const eventActionMapping = await this.getEventActionMapping({
      eventName: response?.event?.name,
      eventCode: eventData?.code,
      eventType: eventData?.type,
      eventStatus: eventData?.status,
      eventMessage: eventData?.message,
      errorReason: eventData?.reason,
      lenderId,
    });

    return eventActionMapping;
  }

  private isMatchOrIgnored(mappingValue: string | undefined, inputValue: string | undefined): boolean {
    if (!mappingValue) {
      return true;
    }
    return mappingValue.toLowerCase() === inputValue?.toLowerCase();
  }

  public async storeEventActionMappingForCustomer({
    response,
    customerId,
    lenderId,
  }: {
    response?: SpenseDecryptedDataType | DcbSpenseDecryptedDataType;
    customerId: number;
    lenderId: LenderEnum;
  }): Promise<CustomerEventActionMapping | null> {
    if (![LenderEnum.DCB_NOVIO, LenderEnum.CREDILIO_GILD].includes(lenderId)) {
      throw new UnProcessableException('Lender not supported for event action mapping');
    }

    const customerEventActionMapping = await CustomerEventActionMapping.findOneBy({ customerId, lenderId });
    let eventActionMapping = await this.getEventActionMappingByWebhookData({ response, lenderId });

    if (!eventActionMapping) {
      eventActionMapping = await this.getDefaultEventActionMapping({ customerEventActionMapping, lenderId });
    }

    if (!eventActionMapping) {
      return null;
    }

    let screen = CustomerScreenEnum.DCB_SDK_LANDING_MODULE;

    if (lenderId === LenderEnum.CREDILIO_GILD) {
      const customer = await Customer.find(customerId);
      if (customer && !customer.customerSbmLeadDetails) {
        await customer.load('customerSbmLeadDetails');
      }
      screen = SbmScreenResolver.getLandingScreen(customer);
    }

    if (customerEventActionMapping) {
      return await CustomerEventActionMapping.validateUpdate(customerEventActionMapping.id, {
        ..._.omit(eventActionMapping, ['primaryActionText']),
        primaryAction: {
          title: eventActionMapping.primaryActionText,
          screen,
          target: OfferBannerTargetEnum.INAPP,
        },
      });
    } else {
      return await CustomerEventActionMapping.validateCreate({
        customerId,
        lenderId,
        ..._.omit(eventActionMapping, ['primaryActionText']),
        primaryAction: {
          title: eventActionMapping.primaryActionText,
          screen,
          target: OfferBannerTargetEnum.INAPP,
        },
      });
    }
  }

  public async getCustomerEventActionMapping({
    customerId,
    lenderId,
  }: {
    customerId: number;
    lenderId: LenderEnum;
  }): Promise<CustomerEventActionMapping | null> {
    return await CustomerEventActionMapping.findOneBy({ customerId, lenderId });
  }

  private async getDefaultEventActionMapping({
    customerEventActionMapping,
    lenderId,
  }: {
    customerEventActionMapping: CustomerEventActionMapping | null;
    lenderId: LenderEnum;
  }): Promise<EventActionMappingType | null> {
    const eventActionMappings = await this.getAll(lenderId);
    const isLastEventFailure =
      ['failure', 'error'].includes(customerEventActionMapping?.eventStatus?.toLowerCase() || '') ||
      ['failure', 'error'].includes(customerEventActionMapping?.eventType?.toLowerCase() || '');

    const defaultMapping = eventActionMappings.find(
      (mapping) =>
        mapping.eventName?.toLowerCase() === 'default' &&
        (isLastEventFailure
          ? mapping.eventType?.toLowerCase() === 'error'
          : mapping.eventType?.toLowerCase() === 'success'),
    );

    if (!defaultMapping) {
      return null;
    }

    return {
      ...defaultMapping,
      step: customerEventActionMapping?.step ?? 1,
    } as EventActionMappingType;
  }
}

export default new EventActionMappingService();
