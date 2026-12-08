import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class PennyDropValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    payInstrument: schema.object().members({
      headDetails: schema.object().members({
        version: schema.string(),
        payMode: schema.string(),
        channel: schema.string(),
        api: schema.string(),
        platform: schema.string(),
        stage: schema.number(),
      }),
      merchDetails: schema.object().members({
        merchId: schema.number(),
        password: schema.string.optional(),
        merchTxnId: schema.string.optional(),
        mccCode: schema.number(),
        merchType: schema.string(),
        merchTxnDate: schema.string.optional(),
      }),
      payDetails: schema.object().members({
        prodDetails: schema.array().members(
          schema.object().members({
            prodName: schema.string(),
            prodAmount: schema.number(),
          }),
        ),
        amount: schema.number(),
        surchargeAmount: schema.number(),
        totalAmount: schema.number(),
        custAccNo: schema.string(),
        custAccIfsc: schema.string(),
        custEmail: schema.string.optional(),
        clientCode: schema.string(),
        txnCurrency: schema.string(),
        remarks: schema.string.optional(),
        signature: schema.string.optional(),
      }),
      payModeSpecificData: schema.object().members({
        subChannel: schema.array().members(schema.string()),
      }),
      custDetails: schema.object().members({
        custFirstName: schema.string(),
        custLastName: schema.string(),
        custEmail: schema.string.optional(),
        custMobile: schema.string(),
        billingInfo: schema.object().members({
          custAddr1: schema.string.optional(),
          custAddr2: schema.string.optional(),
          custCountry: schema.string.optional(),
          custCity: schema.string.optional(),
          custState: schema.string.optional(),
          custZipCode: schema.string.optional(),
        }),
      }),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'firstName.required': 'First name is required',
    'dateOfBirth.required': 'Date of birth is required',
    'telephoneMobile.required': 'Mobile number is required',
    'addressLine1.required': 'Address line 1 is required',
    'cityCode.required': 'City code is required',
    'stateCode.required': 'State code is required',
    'pincode.required': 'Pincode is required',
  };
}
