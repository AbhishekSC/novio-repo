import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { AdminRolesEnum } from 'Contracts/enums/Core';
import { GenderEnum } from 'Contracts/enums/GenderEnum';

export default class AdminUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    roleId: schema.enum(Object.keys(AdminRolesEnum)),
    fullName: schema.string.optional({ trim: true }, [rules.name()]),
    gender: schema.enum.optional(Object.keys(GenderEnum)),
    email: schema.string.optional({ trim: true }, [rules.email()]),
    accessModifiers: schema.object.nullableAndOptional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'mobile.unique': 'Another user with same mobile already exists',
    'fullName.name': 'Please enter a valid name',
    'gender.enum': 'Please enter a valid gender',
    'email.email': 'Please enter a valid email',
  };
}
