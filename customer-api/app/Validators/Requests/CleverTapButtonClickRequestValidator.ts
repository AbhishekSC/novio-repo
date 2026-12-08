import { rules, schema } from '@ioc:Adonis/Core/Validator';
import {} from 'App/Libraries/CleverTap/contract/enums';
import Utils from 'App/Utils/Utils';
import { CleverTapTitleOptionsEnum } from 'Contracts/enums/clevertap';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';

export default class CleverTapButtonClickRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    screen: schema.enum([
      CustomerScreenEnum.PERSONAL_LOAN_SCREEN,
      CustomerScreenEnum.FIXED_DEPOSIT_SCREEN,
      CustomerScreenEnum.CUSTOMER_DASHBOARD,
    ]),
    title: schema.string(),
    customerLeadId: schema.number.optional([rules.requiredWhen('title', '=', CleverTapTitleOptionsEnum.TODO_ACTION)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'screen.required': 'Screen is required',
    'screen.enum': 'Enter a valid screen value',
    'title.required': 'Title is required',
    'customerLeadId.requiredWhen': 'Customer lead id is required',
  };
}
