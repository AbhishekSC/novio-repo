import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { NotificationBannerTypeEnum } from 'Contracts/enums/Banner';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { LenderEnum } from 'Contracts/enums/Lender';
import { DcbCardButtonActionEnum, SbmCardButtonActionEnum } from 'Contracts/enums/ScreenView';

export default class NotificationBannerMasterCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.string(),
    heading: schema.string({ trim: true }, [rules.maxLength(50)]),
    subHeading: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    icon: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    bannerType: schema.enum(Object.values(NotificationBannerTypeEnum)),
    action: schema.object.optional().members({
      ctaText: schema.string.optional({ trim: true }),
      targetUrl: schema.string.optional({ trim: true }),
      screen: schema.enum.optional(Object.values(CustomerScreenEnum)),
      target: schema.string.optional({ trim: true }),
      mode: schema.string.optional({ trim: true }),
    }),
    order: schema.number(),
    isActive: schema.boolean(),
    expiryDate: schema.date.optional({}, [rules.afterOrEqual('today')]),
    physicalCardActivated: schema.boolean.optional(),
    minFdAmount: schema.number.optional(),
    isFirstTransactionCompleted: schema.boolean.optional(),
    isBillGenerated: schema.boolean.optional(),
    isBillPaid: schema.boolean.optional(),
    hasDpd: schema.boolean.optional(),
    lenderId: schema.enum.optional(Object.values(LenderEnum)),
    simBindingRequired: schema.boolean(),
    actionType: schema.enum.optional(Object.values({ ...SbmCardButtonActionEnum, ...DcbCardButtonActionEnum })),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.required': 'Banner ID is required',
    'id.string': 'Please provide a valid banner ID',
    'heading.required': 'Heading is required',
    'heading.maxLength': 'Heading must not exceed {{options.maxLength}} characters',
    'subHeading.maxLength': 'Sub heading must not exceed {{options.maxLength}} characters',
    'icon.maxLength': 'Icon must not exceed {{options.maxLength}} characters',
    'bannerType.required': 'Banner type is required',
    'bannerType.enum': 'Please provide a valid banner type',
    'action.screen.enum': 'Invalid screen value in action',
    'order.required': 'Order is required',
    'isActive.required': 'isActive is required',
    'expiryDate.date': 'Expiry date must be a valid date',
    'expiryDate.afterOrEqual': 'Expiry date must be today or a future date',
    'physicalCardActivated.boolean': 'Physical card activated must be a boolean value',
    'minFdAmount.number': 'Minimum FD amount must be a number',
    'isFirstTransactionCompleted.boolean': 'First transaction completed must be a boolean value',
    'isBillGenerated.boolean': 'Has bill generated must be a boolean value',
    'isBillPaid.boolean': 'Has bill paid must be a boolean value',
    'hasDpd.boolean': 'Has DPD must be a boolean value',
    'lenderId.enum': 'Please provide a valid lender ID',
    'simBindingRequired.required': 'Sim binding required is required',
    'actionType.enum': 'Please provide a valid action type',
  };
}
