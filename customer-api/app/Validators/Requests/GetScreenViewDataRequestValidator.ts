import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { AppThemeEnum } from 'Contracts/enums/ScreenView';

export default class GetScreenViewDataRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    screen: schema.enum.optional(Object.values(CustomerScreenEnum)),
    theme: schema.enum.optional(Object.values(AppThemeEnum)),
    mobile: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'screen.enum': 'Please provide a valid screen',
    'theme.enum': 'Please provide a valid theme',
  };
}
