import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class InitiatePaymentRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    amountInCash: schema.number([rules.range(0, 10000000)]),
    amountInCoins: schema.number([rules.range(0, 10000000)]),
    coinsRedeemed: schema.number([rules.range(0, 1000000)]),
    totalAmount: schema.number([rules.range(1, 10000000)]),
    orderId: schema.string([rules.maxLength(255)]),
    timeoutInSeconds: schema.number([rules.range(60, 3600)]),
    userId: schema.string([rules.maxLength(255)]),
    transactionId: schema.string([rules.maxLength(255)]),
    dateOfTravel: schema.string(),
    metaInfo: schema.object.optional().members({
      orderAmount: schema.object.optional().anyMembers(),
      selectedCampaigns: schema.object.optional().members({
        burnCampaign: schema.object.optional().members({
          type: schema.string([rules.maxLength(50)]),
          offerType: schema.string([rules.maxLength(50)]),
          coinsValue: schema.number([rules.range(0, 10000000)]),
          coinsRedeemed: schema.number([rules.range(0, 1000000)]),
        }),
        earnCampaign: schema.object.optional().members({
          type: schema.string([rules.maxLength(50)]),
          offerType: schema.string([rules.maxLength(50)]),
          earnedCoins: schema.number.optional([rules.range(0, 1000000)]),
          percentagePerBooking: schema.number([rules.range(0, 100)]),
        }),
        discountCampaign: schema.object.optional().members({
          type: schema.string([rules.maxLength(50)]),
          offerType: schema.string([rules.maxLength(50)]),
          discountedAmount: schema.number.optional([rules.range(0, 10000000)]),
          percentagePerBooking: schema.number.optional([rules.range(0, 100)]),
        }),
      }),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'amountInCash.required': 'Amount in cash is required',
    'amountInCash.range': 'Amount in cash must be between 0 and 10,000,000',
    'amountInCoins.required': 'Amount in coins is required',
    'amountInCoins.range': 'Amount in coins must be between 0 and 10,000,000',
    'coinsRedeemed.required': 'Coins redeemed is required',
    'coinsRedeemed.range': 'Coins redeemed must be between 0 and 1,000,000',
    'totalAmount.required': 'Total amount is required',
    'totalAmount.range': 'Total amount must be between 1 and 10,000,000',
    'orderId.required': 'Order ID is required',
    'orderId.maxLength': 'Order ID must not exceed 255 characters',
    'timeoutInSeconds.required': 'Timeout in seconds is required',
    'timeoutInSeconds.range': 'Timeout must be between 60 and 3600 seconds',
    'userId.required': 'User ID is required',
    'userId.maxLength': 'User ID must not exceed 255 characters',
    'transactionId.required': 'Transaction ID is required',
    'transactionId.maxLength': 'Transaction ID must not exceed 255 characters',
    'dateOfTravel.required': 'Date of travel is required',
    'metaInfo.selectedCampaigns.earnCampaign.type.maxLength':
      'Earn campaign type must not exceed {{ options.maxLength }} characters',
    'metaInfo.selectedCampaigns.earnCampaign.offerType.maxLength':
      'Earn campaign offer type must not exceed {{ options.maxLength }} characters',
    'metaInfo.selectedCampaigns.earnCampaign.percentagePerBooking.range':
      'Earn campaign percentage must be between {{ options.start }} and {{ options.stop }}',
    'metaInfo.selectedCampaigns.burnCampaign.coinsRedeemed.range':
      'Burn campaign coins redeemed must be between {{ options.start }} and {{ options.stop }}',
    'metaInfo.selectedCampaigns.discountCampaign.discountedAmount.range':
      'Discount amount must be between {{ options.start }} and {{ options.stop }}',
  };
}
