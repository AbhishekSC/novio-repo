import { EventsList } from '@ioc:Adonis/Core/Event';
import Env from '@ioc:Adonis/Core/Env';
import SmsQueue, { SmsQueueOptions } from 'App/Queues/SmsQueue';
import { SmsTypeEnum } from 'App/Models/SmsLog';
import { SmsTemplateEnum } from 'Contracts/enums/SmsTemplateEnum';
import BureauReportQueue from 'App/Queues/BureauReportQueue';
import RewardMilestoneService from 'App/Services/RewardMilestoneService';
import { RewardMilestoneTierEnum } from 'App/Models/RewardMilestone';
import Customer from 'App/Models/Customer';
import YesEligibilityCheckQueue from 'App/Queues/YesEligibilityCheckQueue';
import { DateTime } from 'luxon';
import CustomerService from 'App/Services/CustomerService';
import RewardsSummaryService from 'App/Services/RewardsSummaryService';

export default class CustomerListener {
  public async handleCustomerRegistrationOtp(options: EventsList['customer:registration_otp']): Promise<void> {
    const smsNotificationOptions: SmsQueueOptions = {
      template: SmsTemplateEnum.CUSTOMER_APP_CC_AUTO_LOGIN,
      mobile: options.mobile,
      params: { otp: options.otp, hashCode: Env.get('SMS_CC_LOGIN_HASHCODE') },
      type: SmsTypeEnum.OTP,
    };
    await SmsQueue.send(smsNotificationOptions);
  }

  public async handleFetchBureauReport(options: EventsList['customer:fetch_bureau_report']): Promise<void> {
    if (!options.isRefresh) {
      await CustomerService.setBureauFetchInitiateDate(options.customerId, DateTime.now().toISO() as string);
    }
    await BureauReportQueue.send({ customerId: options.customerId });
  }

  public async handleCustomerMilestoneCreation(options: EventsList['customer:create_milestone']): Promise<void> {
    const customer = await Customer.find(options.customerId);
    if (!customer) {
      return;
    }
    const { isEligible, threshold } = await RewardMilestoneService.isCustomerEligibleForMilestone(customer);
    if (!isEligible) {
      return;
    }

    const currentRewardMilestone = await RewardMilestoneService.getLatestRewardMilestone(customer.id);
    if (currentRewardMilestone) {
      return;
    }

    await RewardMilestoneService.createMilestone(options.customerId, RewardMilestoneTierEnum.TIER_1, threshold);
  }

  public async handleCustomerYesEligibilityCheck(options: EventsList['customer:yes_eligibility_check']): Promise<void> {
    await YesEligibilityCheckQueue.send(options);
  }

  public async handleRewardsSummaryEvents(options: EventsList['customer:rewards_summary_events']): Promise<void> {
    await RewardsSummaryService.triggerRewardsSummaryEvents({
      customerId: options.customerId,
      status: options.status,
      type: options.type,
      createdAt: options.createdAt,
    });
  }
}
