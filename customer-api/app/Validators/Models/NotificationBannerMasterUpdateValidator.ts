import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { NotificationBannerTypeEnum } from 'Contracts/enums/Banner';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { LenderEnum } from 'Contracts/enums/Lender';
import { DcbCardButtonActionEnum, SbmCardButtonActionEnum } from 'Contracts/enums/ScreenView';

export default class NotificationBannerMasterUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.string.optional(),
    heading: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    subHeading: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    icon: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    bannerType: schema.enum.optional(Object.values(NotificationBannerTypeEnum)),
    action: schema.object.optional().members({
      ctaText: schema.string.optional({ trim: true }),
      targetUrl: schema.string.optional({ trim: true }),
      screen: schema.enum.optional(Object.values(CustomerScreenEnum)),
      target: schema.string.optional({ trim: true }),
      mode: schema.string.optional({ trim: true }),
    }),
    order: schema.number.optional(),
    isActive: schema.boolean.optional(),
    expiryDate: schema.date.optional({}, [rules.afterOrEqual('today')]),
    physicalCardActivated: schema.boolean.optional(),
    minFdAmount: schema.number.optional(),
    isFirstTransactionCompleted: schema.boolean.optional(),
    isBillGenerated: schema.boolean.optional(),
    isBillPaid: schema.boolean.optional(),
    hasDpd: schema.boolean.optional(),
    lenderId: schema.enum.optional(Object.values(LenderEnum)),
    simBindingRequired: schema.boolean.optional(),
    actionType: schema.enum.optional(Object.values({ ...SbmCardButtonActionEnum, ...DcbCardButtonActionEnum })),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.string': 'Please provide a valid banner ID',
    'heading.maxLength': 'Heading must not exceed 50 characters',
    'subHeading.maxLength': 'Sub heading must not exceed 100 characters',
    'icon.maxLength': 'Icon must not exceed 100 characters',
    'bannerType.enum': 'Please provide a valid banner type',
    'expiryDate.date': 'Expiry date must be a valid date',
    'expiryDate.afterOrEqual': 'Expiry date must be today or a future date',
    'physicalCardActivated.boolean': 'Physical card activated must be a boolean value',
    'minFdAmount.number': 'Minimum FD amount must be a number',
    'isFirstTransactionCompleted.boolean': 'First transaction completed must be a boolean value',
    'isBillGenerated.boolean': 'Has bill generated must be a boolean value',
    'isBillPaid.boolean': 'Has bill paid must be a boolean value',
    'hasDpd.boolean': 'Has DPD must be a boolean value',
    'lenderId.enum': 'Please provide a valid lender ID',
    'actionType.enum': 'Please provide a valid action type',
  };
}
