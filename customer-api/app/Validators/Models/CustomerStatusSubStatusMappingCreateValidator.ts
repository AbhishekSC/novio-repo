import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { ApplicationCreatedByEnum } from 'App/Libraries/CredilioApi/contracts/enum/core';
import CustomerStatusSubStatusMapping from 'App/Models/CustomerStatusSubStatusMapping';
import Utils from 'App/Utils/Utils';
import {
  ApplicationListGroupEnum,
  CustomerLeadTypeEnum,
  CustomerLinkTypeEnum,
} from 'Contracts/enums/CustomerStatusSubStatusMappingEnum';
import { LenderEnum } from 'Contracts/enums/Lender';
import { ProductEnum } from 'Contracts/enums/ProductEnum';

export default class CustomerStatusSubStatusMappingCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: CustomerStatusSubStatusMapping.table, column: 'id' })]),
    lenderId: schema.enum.nullableAndOptional(Object.values(LenderEnum)),
    productId: schema.enum(Object.values(ProductEnum)),
    currentValue: schema.string({ trim: true }, [rules.maxLength(200)]),
    subStatus: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(200)]),
    displayStatus: schema.string({ trim: true }, [rules.maxLength(200)]),
    nextValue: schema.string({ trim: true }, [rules.maxLength(200)]),
    applicationListGroup: schema.enum(Object.values(ApplicationListGroupEnum)),
    linkType: schema.enum.nullableAndOptional(Object.values(CustomerLinkTypeEnum)),
    leadType: schema.enum(Object.values(CustomerLeadTypeEnum)),
    isClickable: schema.boolean(),
    createdBy: schema.enum(Object.values(ApplicationCreatedByEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'lenderId.enum': 'Enter a valid Lender Id',
    'productId.required': 'Product Id is required',
    'productId.enum': 'Enter a valid Product Id',
    'currentValue.required': 'Current value is required',
    'currentValue.maxLength': 'Current value can be max {{ options.maxLength }} characters long',
    'subStatus.maxLength': 'Sub status can be max {{ options.maxLength }} characters long',
    'displayStatus.required': 'Display status is required',
    'displayStatus.maxLength': 'Display status can be max {{ options.maxLength characters long',
    'nextValue.required': 'Next value is required',
    'nextValue.maxLength': 'Next value can be max {{ options.maxLength }} characters long',
    'applicationListGroup.required': 'Application List Group is required',
    'applicationListGroup.enum': 'Enter a valid Application List Group',
    'linkType.enum': 'Enter a valid Link type',
    'leadType.required': 'Lead type is Required',
    'leadType.enum': 'Enter a valid Lead type',
    'isClickable.required': 'Please specific that it is clickable or not',
    'createdBy.required': 'Created by is required',
    'createdBy.enum': 'Please provide a valid created by',
  };
}
