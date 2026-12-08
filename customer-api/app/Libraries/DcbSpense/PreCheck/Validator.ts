import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    flow: schema.string(),
    program: schema.string(),
    module: schema.string(),
    device: schema.object.optional().members({
      device_uuid: schema.string.optional(),
      phone_country_code: schema.string.optional(),
      phone: schema.string.optional(),
      email: schema.string.optional(),
      ip: schema.string.optional(),
      manufacturer: schema.string.optional(),
      model: schema.string.optional(),
      os: schema.string.optional(),
      app_version: schema.string.optional(),
      os_version: schema.string.nullableAndOptional(),
    }),
    phone: schema.object().members({
      phone: schema.string(),
      validated_at: schema.string(),
    }),
    email: schema.object.optional().members({
      email: schema.string(),
      validated_at: schema.string(),
    }),
    pan: schema.object.optional().members({
      pan: schema.string(),
      dob: schema.string(),
      name: schema.string(),
    }),
    communicationAddress: schema.object.optional().members({
      address: schema.string.optional(),
      locality: schema.string.optional(),
      landmark: schema.string.optional(),
      vtc: schema.string.optional(),
      district: schema.string.optional(),
      state: schema.string.optional(),
      country: schema.string.optional(),
      pincode: schema.number.optional(),
      source: schema.string.optional(),
    }),
    consent: schema.array.optional().members(
      schema.object().members({
        name: schema.string.optional(),
        value: schema.boolean.optional(),
        type: schema.string.optional(),
        timestamp: schema.string.optional(),
        ip_address: schema.string.optional(),
        device_uuid: schema.string.optional(),
        expiry: schema.string.optional(),
      }),
    ),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
