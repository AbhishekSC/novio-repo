import { rules, schema } from '@ioc:Adonis/Core/Validator';
import CustomerSplashScreen from 'App/Models/CustomerSplashScreen';
import Utils from 'App/Utils/Utils';
import { CustomerSplashScreenTypeEnum } from 'Contracts/enums/CustomerSplashScreenTypeEnum';

export default class CustomerSplashScreenCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.string({ trim: true }, [rules.unique({ table: CustomerSplashScreen.table, column: 'id' })]),
    name: schema.string({ trim: true }, [rules.maxLength(100)]),
    type: schema.enum(Object.values(CustomerSplashScreenTypeEnum)),
    url: schema.string({ trim: true }, [rules.url(), rules.maxLength(200)]),
    duration: schema.number(),
    startDate: schema.date.optional({}, [rules.requiredWhen('type', '=', CustomerSplashScreenTypeEnum.CUSTOM)]),
    endDate: schema.date.optional({}, [rules.requiredWhen('type', '=', CustomerSplashScreenTypeEnum.CUSTOM)]),
    isActive: schema.boolean(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.required': 'Id is required',
    'id.unique': 'Id has to be unique',
    'name.maxLength': 'Name should be max {{ options.maxLength }} characters',
    'name.required': 'Name is required',
    'url.required': 'url is required',
    'url.url': 'Please enter a valid url',
    'url.maxLength': 'url should be max {{ options.maxLength }} characters',
    'type.enum': 'Enter a valid type',
    'duration.required': 'Duration is required',
    'startDate.requiredWhen': 'Start date is required for custom type',
    'endDate.requiredWhen': 'End date is required for custom type',
    'isActive.required': 'Please specify the screen is active or not',
  };
}
