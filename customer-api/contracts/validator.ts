declare module '@ioc:Adonis/Core/Validator' {
  import { Rule } from '@ioc:Adonis/Core/Validator';

  export interface Rules {
    age(options?: { min?: number; max?: number }): Rule;
    code(options?: { maxLength: number }): Rule;
    name(options?: { maxLength: number }): Rule;
    pan(options?: { individualOnly?: boolean }): Rule;
    phone(options?: { allowDummyMobile: boolean }): Rule;
    stringNotEqualToField(options: { fieldToCompare: string; checkLength?: boolean }): Rule;
    emailList(): Rule;
    pincode(): Rule;
    aadhaar(): Rule;
    nameWithSpecialChar(): Rule;
    integer(): Rule;
    panLimit(options?: { excludeCustomerId?: number | unknown }): Rule;
    fullName(): Rule;
  }
}
