import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { DiscoveryScreenSelectedLenderEnum } from 'Contracts/enums/Customer';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class CustomerMobileHashValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    hash: schema.string({ trim: true }),
    mobile: schema.number([rules.phone()]),
    utmOrgCode: schema.string.optional({ trim: true }),
    fullName: schema.string.optional({ trim: true }, [rules.maxLength(150), rules.minLength(3)]),
    deeplinkType: schema.string.optional(),
    referralCode: schema.string.optional({ trim: true }),
    discoveryScreenSelectedLender: schema.enum.nullableAndOptional([
      ...Object.values(LenderEnum),
      ...Object.values(DiscoveryScreenSelectedLenderEnum),
    ]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'hash.required': 'Hash is required',
    'mobile.required': 'Mobile number is required',
    'fullName.maxLength': 'Name can be max {{ options.maxLength }} characters long',
    'fullName.minLength': 'Name must be minimum {{ options.minLength }} characters long',
    'discoveryScreenSelectedLender.enum': 'Please provide a valid lender name',
  };
}
