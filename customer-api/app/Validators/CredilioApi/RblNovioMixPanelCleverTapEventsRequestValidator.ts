import { rules, schema } from '@ioc:Adonis/Core/Validator';
import {
  RblNovioCleverTapEvents,
  RBlNovioSelectedCardRequiredCleverTapEvents,
} from 'App/Libraries/CleverTap/contract/constants';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import Utils from 'App/Utils/Utils';

export default class RblNovioMixPanelCleverTapEventsRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.number([rules.phone()]),
    name: schema.string(),
    eventName: schema.enum(RblNovioCleverTapEvents),
    recommendedCardsList: schema.string.optional([
      rules.requiredWhen('eventName', 'in', [CleverTapEventEnum.CT_RECOMMENDATION_PAGE_REACHED]),
    ]),
    offeredRblCardVariants: schema.string.optional([
      rules.requiredWhen('eventName', 'in', [CleverTapEventEnum.CT_RBL_NOVIO_ELIGIBLE_CASE_SCREEN]),
    ]),
    selectedRblCardVariant: schema.string.optional([
      rules.requiredWhen('eventName', 'in', RBlNovioSelectedCardRequiredCleverTapEvents),
    ]),
    resumeLink: schema.string.optional([rules.url(), rules.requiredWhen('eventName', 'in', RblNovioCleverTapEvents)]),
    creditLimit: schema.number.optional([
      rules.requiredWhen('eventName', 'in', [CleverTapEventEnum.CT_RBL_NOVIO_ELIGIBLE_CASE_SCREEN]),
    ]),
    mixPanelEventName: schema.enum(Object.values(MixPanelEventsEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'mobile.required': 'Mobile is required',
    'mobile.phone': 'Enter a valid mobile number',
    'name.required': 'Name is required',
    'eventName.required': 'Event name is required',
    'eventName.enum': 'Enter a valid event name',
    'recommendedCardsList.requiredWhen': 'Recommended card list is required',
    'offeredRblCardVariants.requiredWhen': 'Offered Rbl card variants are required',
    'selectedRblCardVariant.requiredWhen': 'Selected Rbl card variant is required',
    'resumeLink.requiredWhen': 'Resume link is required',
    'resumeLink.url': 'Enter a valid url',
    'creditLimit.requiredWhen': 'Credit limit is reqquired',
    'mixPanelEventName.required': 'Event name is required',
    'mixPanelEventName.enum': 'Enter a valid event name',
  };
}
