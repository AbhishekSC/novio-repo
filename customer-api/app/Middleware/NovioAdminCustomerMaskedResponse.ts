import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import Utils from 'App/Utils/Utils';
import {
  IgnoreMaskField,
  CustomerSbmSummaryMaskFieldEnum,
  CustomerDetailsMaskFieldEnum,
  CustomerDcbSummaryMaskFieldEnum,
} from 'Contracts/enums/Admin';

export default class NovioAdminCustomerMaskedResponse {
  public async handle({ response }: HttpContextContract, next: () => Promise<void>): Promise<void> {
    await next();

    const responseBody = response.getBody();

    if (this.isValidObjectResponse(responseBody)) {
      const maskedResponseData = this.maskedDataInObject(responseBody);
      response.send(maskedResponseData);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private isValidObjectResponse(responseBody: any): boolean {
    return responseBody && typeof responseBody === 'object';
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private maskedDataInObject(data: any): any {
    if (Array.isArray(data)) {
      return data.map((item) => this.maskedDataInObject(item));
    }

    if (this.isObject(data)) {
      return this.processObjectProperties(data);
    }

    return data;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private isObject(value: any): boolean {
    return value && typeof value === 'object' && !Array.isArray(value);
  }

  private processObjectProperties(originalObject: Record<string, unknown>): Record<string, unknown> {
    const maskedObject = { ...originalObject };

    for (const propertyKey in maskedObject) {
      const value = maskedObject[propertyKey];
      if (maskedObject.hasOwnProperty(propertyKey) && (value || typeof value === 'boolean')) {
        if (this.isMaskedDataField(propertyKey)) {
          maskedObject[propertyKey] = this.applyMaskingByFieldType(
            propertyKey as
              | CustomerDetailsMaskFieldEnum
              | CustomerSbmSummaryMaskFieldEnum
              | CustomerDcbSummaryMaskFieldEnum,
            value,
          );
        } else if (IgnoreMaskField.includes(propertyKey)) {
          maskedObject[propertyKey] = value;
        } else if (this.isObject(maskedObject[propertyKey])) {
          maskedObject[propertyKey] = this.maskedDataInObject(value);
        }
      }
    }

    return maskedObject;
  }

  private isMaskedDataField(propertyKey: string): boolean {
    return [
      ...Object.values(CustomerDetailsMaskFieldEnum),
      ...Object.values(CustomerDcbSummaryMaskFieldEnum),
      ...Object.values(CustomerSbmSummaryMaskFieldEnum),
    ].includes(
      propertyKey as CustomerDetailsMaskFieldEnum | CustomerSbmSummaryMaskFieldEnum | CustomerDcbSummaryMaskFieldEnum,
    );
  }

  private applyMaskingByFieldType(
    fieldType: CustomerDetailsMaskFieldEnum | CustomerSbmSummaryMaskFieldEnum | CustomerDcbSummaryMaskFieldEnum,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    fieldValue: any,
  ): string {
    switch (fieldType) {
      case CustomerDetailsMaskFieldEnum.MOBILE:
        return Utils.maskData('mobile', fieldValue);

      case CustomerDetailsMaskFieldEnum.PAN:
        return Utils.maskData('pan', fieldValue);

      case CustomerDetailsMaskFieldEnum.DATE_OF_BIRTH:
        return Utils.maskBirthDate();

      case CustomerDetailsMaskFieldEnum.BUREAU_SCORE:
        return '***';

      case CustomerDetailsMaskFieldEnum.SBM_EMAIL:
      case CustomerDetailsMaskFieldEnum.DCB_EMAIL:
        return Utils.maskData('email', fieldValue);

      case CustomerDcbSummaryMaskFieldEnum.AGE:
      case CustomerSbmSummaryMaskFieldEnum.AGE:
        return '**';

      default:
        return '******';
    }
  }
}
