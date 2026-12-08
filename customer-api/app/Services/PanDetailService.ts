import { DateTime } from 'luxon';
import { GenderEnum } from 'Contracts/enums/GenderEnum';
import { Signzy, SignzyResponse, SignzySuccessResponse } from 'App/Libraries/Signzy/Base';
import InternalException from 'App/Exceptions/InternalException';
import PanDetail from 'App/Models/PanDetail';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import Utils from 'App/Utils/Utils';
import CredilioApiService from 'App/Libraries/CredilioApi';
import CustomerService from './CustomerService';
import { VerifyPanResponseDataType } from 'App/Libraries/CredilioApi/VerifyPan';
import Mobile from 'App/Models/Mobile';

export type VerifyPanPayloadType = {
  pan: string;
};

export type PanDetailResponse = SignzySuccessResponse['result'] & {
  fatherName?: string;
};

const DUMMY_PAN = 'AAAAA0000A';

class PanDetailService {
  private async getExistingPanDetails(
    customerId: number,
    pan: string,
  ): Promise<{
    panDetails: PanDetail | null;
    isFetchedFromCredilio: boolean;
  }> {
    const panDetails = await PanDetail.findBy('pan', pan);

    if (panDetails) {
      return { panDetails, isFetchedFromCredilio: false };
    } else {
      const credilioPanDetailsResponse = await CredilioApiService.gePanDetails(customerId, { pan });

      if (credilioPanDetailsResponse.success) {
        return { panDetails: credilioPanDetailsResponse.data as PanDetail, isFetchedFromCredilio: true };
      }
      return { panDetails: null, isFetchedFromCredilio: false };
    }
  }

  public async getPanDetail(customerId: number, pan: string): Promise<PanDetailResponse> {
    const existingPanDetailResponse = await this.getExistingPanDetails(customerId, pan);
    const existingPanDetail = existingPanDetailResponse.panDetails;

    let panDetail: PanDetailResponse | undefined;
    if (existingPanDetail && !Utils.isEmptyObject(existingPanDetail)) {
      if (this.isExpired(existingPanDetail.updatedAt) || this.isError(existingPanDetail.panResponse)) {
        await PanDetail.deleteBy({ pan });
      } else {
        panDetail =
          (existingPanDetail.panResponse?.response?.result as unknown as PanDetailResponse) ??
          existingPanDetail.panResponse?.result;

        if (panDetail && existingPanDetailResponse.isFetchedFromCredilio) {
          await PanDetail.create({
            pan,
            identityResponse: existingPanDetail.identityResponse,
            panResponse: existingPanDetail.panResponse,
          });
        }
      }
    }

    if (!panDetail || Utils.isEmptyObject(panDetail)) {
      let panResponse;
      try {
        panResponse = await this.getPanDetailFromSignzy(pan);
        if (panResponse?.result?.name) {
          panResponse.result.name = [
            panResponse.result.firstName,
            panResponse.result.middleName,
            panResponse.result.lastName,
          ]
            .filter((v) => v)
            .join(' ')
            .trim();
        }

        await PanDetail.create({ pan, panResponse });
      } catch (error) {
        throw new InternalException('Unable to fetch PAN Details, we suggest you try after sometime.');
      }

      if (this.isNotFound(panResponse)) {
        throw new UnProcessableException('Enter a valid PAN number.');
      }

      if (this.isError(panResponse)) {
        throw new UnProcessableException('Unable to fetch PAN Details, we suggest you try after sometime.');
      }
      panDetail = panResponse.result;
    }

    if (panDetail) {
      const names = await Utils.getUserName(panDetail.name);
      panDetail.firstName = names.firstName;
      panDetail.middleName = names.middleName;
      panDetail.lastName = names.lastName;
    }

    return panDetail as PanDetailResponse;
  }

  private async getPanDetailFromSignzy(pan: string): Promise<SignzyResponse> {
    const signzy = new Signzy();
    return signzy.getPanDetail(pan);
  }

  private isExpired(date: DateTime): boolean {
    const now = DateTime.local();
    const { days } = now.diff(date, 'days').toObject();
    return !!days && days >= 365 * 5;
  }

  private isError(panResponse: SignzyResponse): boolean {
    return !!panResponse?.error;
  }

  private isNotFound(panResponse: SignzyResponse): boolean {
    return panResponse?.error?.statusCode === 404;
  }

  public getGenderFromTitle(title: string): GenderEnum | undefined {
    title = title.toLowerCase().trim();

    if (['shri', 'kumar'].includes(title)) {
      return GenderEnum.MALE;
    } else if (['shrimati', 'smt', 'kumari', 'm/s'].includes(title)) {
      return GenderEnum.FEMALE;
    } else {
      return undefined;
    }
  }

  public isDummyPan(panToCheck: string): boolean {
    return DUMMY_PAN === panToCheck.toUpperCase();
  }

  public getDummyPan(): string {
    return DUMMY_PAN;
  }

  public async verifyCustomerPan(authUser: Mobile, data: VerifyPanPayloadType): Promise<VerifyPanResponseDataType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    if (!customer.fullName) {
      throw new UnProcessableException('Customer name not found');
    }

    const response = await CredilioApiService.verifyPan(
      { customerId: customer.id },
      {
        pan: data.pan,
        name: customer.fullName,
      },
    );

    if (!response.data) {
      throw new UnProcessableException('Something went wrong while PAN verification');
    }

    return {
      isPanValid: !!response.data.isPanValid,
    };
  }
}

export default new PanDetailService();
