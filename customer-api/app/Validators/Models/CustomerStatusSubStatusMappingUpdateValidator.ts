import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { ApplicationCreatedByEnum } from 'App/Libraries/CredilioApi/contracts/enum/core';
import Utils from 'App/Utils/Utils';
import {
  ApplicationListGroupEnum,
  CustomerLeadTypeEnum,
  CustomerLinkTypeEnum,
} from 'Contracts/enums/CustomerStatusSubStatusMappingEnum';
import { LenderEnum } from 'Contracts/enums/Lender';
import { ProductEnum } from 'Contracts/enums/ProductEnum';

export default class CustomerStatusSubStatusMappingUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    lenderId: schema.enum.nullableAndOptional(Object.values(LenderEnum)),
    productId: schema.enum.optional(Object.values(ProductEnum)),
    currentValue: schema.string.optional({ trim: true }, [rules.maxLength(200)]),
    subStatus: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(200)]),
    displayStatus: schema.string.optional({ trim: true }, [rules.maxLength(200)]),
    nextValue: schema.string.optional({ trim: true }, [rules.maxLength(200)]),
    applicationListGroup: schema.enum.optional(Object.values(ApplicationListGroupEnum)),
    linkType: schema.enum.nullableAndOptional(Object.values(CustomerLinkTypeEnum)),
    leadType: schema.enum.optional(Object.values(CustomerLeadTypeEnum)),
    isClickable: schema.boolean.optional(),
    createdBy: schema.enum.optional(Object.values(ApplicationCreatedByEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'lenderId.enum': 'Enter a valid Lender Id',
    'productId.enum': 'Enter a valid Product Id',
    'currentValue.maxLength': 'Current value can be max {{ options.maxLength }} characters long',
    'subStatus.maxLength': 'Sub status can be max {{ options.maxLength }} characters long',
    'displayStatus.maxLength': 'Display Status can be max {{ options.maxLength }} characters long',
    'nextValue.maxLength': 'Next value can be max {{ options.maxLength }} characters long',
    'applicationListGroup.enum': 'Enter a valid Application List Group',
    'linkType.enum': 'Enter a valid Link Type',
    'leadType.enum': 'Enter a valid Lead Type',
    'createdBy.enum': 'Please provide a valid created by',
  };
}
