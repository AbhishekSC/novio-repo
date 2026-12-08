import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Admin from 'App/Models/Admin';
import Utils from 'App/Utils/Utils';
import { AdminRolesEnum } from 'Contracts/enums/Core';
import { GenderEnum } from 'Contracts/enums/GenderEnum';

export default class AdminCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number(),
    mobile: schema.number([rules.unsigned(), rules.unique({ column: Admin.columnName('mobile'), table: Admin.table })]),
    roleId: schema.enum(Object.keys(AdminRolesEnum)),
    fullName: schema.string({ trim: true }, [rules.name()]),
    gender: schema.enum(Object.keys(GenderEnum)),
    email: schema.string({ trim: true }, [rules.email()]),
    accessModifiers: schema.object.nullableAndOptional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.required': 'ID not generated',
    'mobile.required': 'Please enter Mobile',
    'mobile.unique': 'Another user with same mobile already exists',
    'roleId.required': 'Please assign a role to user',
    'fullName.required': 'Please enter Full name of the user',
    'fullName.name': 'Please enter a valid name',
    'gender.required': 'Please enter gender for the user',
    'gender.enum': 'Please enter a valid gender',
    'email.required': 'Please enter an email for the user',
    'email.email': 'Please enter a valid email',
  };
}
