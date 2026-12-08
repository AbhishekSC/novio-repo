import Env from '@ioc:Adonis/Core/Env';
import Event from '@ioc:Adonis/Core/Event';
import Mobile from 'App/Models/Mobile';
import UnregisteredCustomer from 'App/Models/UnregisteredCustomer';
import { CleverTapQueueOptions } from 'App/Queues/CleverTapQueue';
import { ClevertapWebhookPayloadType } from 'App/Queues/CleverTapWebhookQueue';
import Utils from 'App/Utils/Utils';
import { RblNovioMixPanelCleverTapEventsPayloadType } from 'Contracts/types/CleverTap';
import _ from 'lodash';
import CustomerService from './CustomerService';
import UnregisteredCustomerService from './UnregisteredCustomerService';
import SbmSingularWebhookQueue from 'App/Queues/SbmSingularWebhookQueue';

class CleverTapService {
  public async addBannerCallback(callbackResponse: ClevertapWebhookPayloadType): Promise<{ success: boolean }> {
    try {
      Event.emit('clevertap:add_banner_callback', callbackResponse);
      return { success: true };
    } catch (error) {
      return { success: false };
    }
  }

  public async complimentaryOfferCallback(
    callbackResponse: ClevertapWebhookPayloadType,
  ): Promise<{ success: boolean }> {
    try {
      Event.emit('clevertap:complimentary_offer_callback', callbackResponse);
      return { success: true };
    } catch (error) {
      return { success: false };
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public async storeSbmCallback(callbackResponse: any): Promise<{ success: boolean }> {
    try {
      await SbmSingularWebhookQueue.send({ payload: callbackResponse });
      return {
        success: true,
      };
    } catch (error) {
      return { success: false };
    }
  }

  public async storeButtonClick(user: Mobile, payload: CleverTapQueueOptions): Promise<{ success: boolean }> {
    try {
      Event.emit('clevertap:button_clicked', { ...payload, customerId: user.customerId });
      return { success: true };
    } catch (error) {
      return { success: false };
    }
  }

  public async handleRblNovioMixPanelCleverTapEvents(
    payload: RblNovioMixPanelCleverTapEventsPayloadType,
  ): Promise<{ success: boolean }> {
    try {
      const customer = await CustomerService.getCustomerByMobile(payload.mobile);
      const unregisteredCustomer = await UnregisteredCustomerService.getUnregisteredCustomerByMobile(payload.mobile);

      if (!customer && !unregisteredCustomer) {
        await UnregisteredCustomer.validateCreate({ mobile: payload.mobile });
      }

      Event.emit('clevertap:rbl_novio', {
        ...payload,
        resumeDeepLink: this.getRblNovioDeeplink(),
        step: payload.eventName,
      });

      Event.emit('mixpanel:rbl_novio', {
        ..._.omit(payload, 'eventName'),
        step: payload.mixPanelEventName,
        customerId: customer?.id,
      });

      return { success: true };
    } catch (error) {}
    return { success: false };
  }

  private getRblNovioDeeplink(): string {
    return Utils.isProduction()
      ? `${Env.get(
          'APP_BASE_URL',
        )}/?link=https://novio.in/INTERMEDIATE_LENDER_SCREEN?apn=com.novio.customer&isi=6499318900&ibi=com.novio.customer`
      : `https://dev-app.novio.in/?link=https://novio.in/INTERMEDIATE_LENDER_SCREEN?isi=6499318900&ibi=com.novio.customer.d12%22`;
  }
}

export default new CleverTapService();
