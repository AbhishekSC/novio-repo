import { column } from '@ioc:Adonis/Lucid/Orm';
import { DcbSpenseGenderEnum } from 'Contracts/enums/DcbSpense';
import BaseNumberIdModel from './BaseNumberIdModel';
// import SpendVoucherService from 'App/Services/SpendVoucherService';
// import { LenderEnum } from 'Contracts/enums/Lender';

export default class CustomerDcbSummary extends BaseNumberIdModel {
  public static table = 'tbl_customer_dcb_summaries';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public creditLimit: number;

  @column()
  public maritalStatus: string;

  @column()
  public referer: string;

  @column()
  public utmSource: string;

  @column()
  public utmCampaign: string;

  @column()
  public age: number;

  @column()
  public gender: DcbSpenseGenderEnum;

  @column()
  public permanentAddress: string;

  @column()
  public presentAddress: string;

  @column()
  public pincode: number;

  @column()
  public cardIssuedDate: Date;

  @column()
  public virtualCardActivated: boolean;

  @column()
  public physicalCardEligible: boolean;

  @column()
  public dispatchDate: Date;

  @column()
  public awb: string;

  @column()
  public physicalCardActivated: boolean;

  @column()
  public cardClosed: boolean;

  @column()
  public cardClosedDate: Date;

  @column()
  public cardBlocked: boolean;

  @column()
  public statementGeneratedDate: Date;

  @column()
  public billPaid: boolean;

  @column()
  public paymentDueStatus: string;

  @column()
  public paymentDueAmount: number;

  // Credit card utilization data from webhook event
  @column()
  public cardUtilization: number;

  @column()
  public dpd: number;

  @column()
  public hasDpd: boolean;

  @column()
  public statusChangeDate: Date;

  @column()
  public billingCycleChanged: boolean;

  @column()
  public transactionsEnabled: boolean;

  @column()
  public numberOfTransactions: number;

  @column()
  public totalTransactionAmount: number;

  @column()
  public atmTransactionAmount: number;

  @column()
  public onlineTransactionAmount: number;

  @column()
  public domesticAtmEnabled: boolean;

  @column()
  public domesticPosEnabled: boolean;

  @column()
  public domesticOnlineEnabled: boolean;

  @column()
  public domesticContactlessEnabled: boolean;

  @column()
  public internationalAtmEnabled: boolean;

  @column()
  public internationalPosEnabled: boolean;

  @column()
  public internationalOnlineEnabled: boolean;

  @column()
  public internationalContactlessEnabled: boolean;

  @column()
  public internationalEnabled: boolean;

  @column()
  public dynamicCurrencyConversion: boolean;

  @column()
  public topUpsDone: boolean;

  @column()
  public totalTopUps: number;

  @column()
  public fdSuccessDate: Date;

  @column()
  public fdRefundDate: Date;

  @column()
  public fdCreatedDate: Date;

  @column()
  public kycInitiatedDate: Date;

  @column()
  public kycCompletedDate: Date;

  @column()
  public vkycAttempt: number;

  @column()
  public refundCount: number;

  @column()
  public threshold: number;

  // Sum of all ledger transaction values for the customer
  @column()
  public totalUtilized: number;

  // Percentage of credit utilized: (totalUtilized / creditLimit) * 100
  @column()
  public totalUtilization: number;

  @column()
  public availableLimit: number;

  @column()
  public cardLastFourDigits: string;

  @column()
  public paymentOverdue: boolean;

  @column()
  public cardActivationDate: Date;

  @column()
  public isPermanentRejected: boolean;

  @column()
  public permanentRejectionDate: Date;

  // Disabled spend voucher assignment for now, as per the latest requirements. Uncomment the following lines if spend voucher assignment is needed in the future.
  // @beforeUpdate()
  // public static markFirstThresholdAssignment(instance: CustomerDcbSummary): void {
  //   const previousThreshold = instance.$original.threshold;
  //   const currentThreshold = instance.threshold;

  //   instance.$extras.isThresholdAssignedFirstTime =
  //     (previousThreshold === undefined || previousThreshold === null) &&
  //     currentThreshold !== undefined &&
  //     currentThreshold !== null;
  // }

  // @afterUpdate()
  // public static async assignSpendVoucherToCardIssuedCustomer(instance: CustomerDcbSummary): Promise<void> {
  //   const isThresholdAssignedFirstTime = Boolean(instance.$extras.isThresholdAssignedFirstTime);

  //   if (isThresholdAssignedFirstTime && instance.threshold !== undefined && instance.threshold !== null) {
  //     // await SpendVoucherService.assignSpendVoucherToCardIssuedCustomer({
  //     //   customerId: instance.customerId,
  //     //   fdAmount: instance.threshold,
  //     //   lender: LenderEnum.DCB_NOVIO,
  //     // });
  //   }
  // }
}
