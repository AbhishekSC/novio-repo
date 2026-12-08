import UnProcessableException from 'App/Exceptions/UnProcessableException';
import AppsFlyerWebhookLog from 'App/Models/AppsFlyerWebhookLog';
import Customer from 'App/Models/Customer';
import CustomerDevice from 'App/Models/CustomerDevice';
import Mobile from 'App/Models/Mobile';
import AppsFlyerWebhookQueue from 'App/Queues/AppsFlyerWebhookQueue';
import { SuccessType } from 'Contracts/types/Core';
import CustomerRegistrationService from './CustomerRegistrationService';
import { OnboardingLenderDeeplinkAssignmentEnum } from 'Contracts/enums/ScreenView';

class AppsFlyerService {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public async storeCallback(callbackResponse: any): Promise<{ success: boolean }> {
    try {
      const appsFlyerWebhookLog = await AppsFlyerWebhookLog.validateCreate({ payload: callbackResponse });
      await AppsFlyerWebhookQueue.send(appsFlyerWebhookLog);
      return { success: true };
    } catch (error) {
      throw new UnProcessableException('Cannot store the postback, Please retry');
    }
  }

  public async updateAppsFlyerId(user: Mobile, appsFlyerId: string): Promise<SuccessType> {
    const customerDevice = await CustomerDevice.findBy('customerId', user.customerId);
    if (!customerDevice) {
      return { success: false };
    }

    if (customerDevice.appsFlyerId === appsFlyerId) {
      return { success: true };
    }

    try {
      await CustomerDevice.validateUpdate(customerDevice.id, {
        appsFlyerId,
      });
      return { success: true };
    } catch (error) {
      return { success: false };
    }
  }

  public async updateAppsFlyerDeeplinkAttributes(
    user: Mobile,
    deeplinkAttributes: Record<string, unknown>,
  ): Promise<SuccessType & Record<string, unknown>> {
    const customer = await Customer.find(user.customerId);
    if (!customer) {
      throw new Error('Customer not found');
    }
    let lenderDeeplink;
    if (deeplinkAttributes?.onboardingLenderDeeplinkAssignment) {
      const onboardingLenderDeeplinkAssignment =
        (Object.values(OnboardingLenderDeeplinkAssignmentEnum).find(
          (enumValue) =>
            enumValue.toLowerCase() ===
            (deeplinkAttributes?.onboardingLenderDeeplinkAssignment as string).toLowerCase(),
        ) as OnboardingLenderDeeplinkAssignmentEnum | undefined) ?? OnboardingLenderDeeplinkAssignmentEnum.NONE;
      if (
        onboardingLenderDeeplinkAssignment &&
        onboardingLenderDeeplinkAssignment !== OnboardingLenderDeeplinkAssignmentEnum.NONE
      ) {
        lenderDeeplink = await CustomerRegistrationService.assignLenderFromDeeplinkType(
          customer,
          onboardingLenderDeeplinkAssignment,
        );
      }
    } else if (deeplinkAttributes?.referralCode) {
      const referralCodeUpdate = await CustomerRegistrationService.assignReferralCodeViaDeeplinkUpdate({
        customer,
        referralCode: deeplinkAttributes.referralCode as string,
        referrerCodeType: 'APPSFLYER_DEEPLINK',
      });
      return {
        success: true,
        lenderDeeplink,
        referralCodeUpdated: referralCodeUpdate.updated,
        referralCodeUpdateReason: referralCodeUpdate.reason,
      };
    }
    return { success: true, lenderDeeplink };
  }

  public async updateFirebaseAppInstanceId(user: Mobile, appInstanceId: string): Promise<SuccessType> {
    const customer = await Customer.find(user.customerId);
    if (!customer) {
      return { success: false };
    }
    const customerDevice = await CustomerDevice.findBy('customerId', customer.id);
    if (!customerDevice) {
      return { success: false };
    }

    if (customerDevice.appInstanceId === appInstanceId) {
      return { success: true };
    }

    try {
      await CustomerDevice.validateUpdate(customerDevice.id, {
        appInstanceId: appInstanceId,
      });
      return { success: true };
    } catch (error) {
      return { success: false };
    }
  }
}
export default new AppsFlyerService();
