import UnProcessableException from 'App/Exceptions/UnProcessableException';
import IobCustomerDetail, { IobCustomerDetailMetaType } from 'App/Models/IobCustomerDetail';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';
import IobRequestResponseLog from 'App/Models/IobRequestResponseLog';
import { GenderEnum } from 'Contracts/enums/GenderEnum';
import { IobApiStepEnum, IobEmploymentTypeEnum, IobStatusEnum, IobSubStatusEnum } from 'Contracts/enums/Iob';
import { AadhaarEkycResponseDataType } from '../CoreBanking/AadhaarValidationEkyc';
import VkycAuthService, { VkycAuthRequestDataType } from './VkycAuth';
import VkycDataService, { VkycDataRequestDataType } from './VkycData';
import { DateTime } from 'luxon';
import VkycStatusService from './VkycStatus';
import IobMasterService from 'App/Services/IobMasterService';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import { IobApiStepToMonitoringCodeMap } from '../contracts/constant';
import IobHelper from '../IobHelper';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { AppsFlyerEventEnum } from 'App/Libraries/AppsFlyer/contract/enums';
import IobCustomerService from 'App/Services/IobCustomerService';

const OCCUPATION_CODE_MAP: Record<IobEmploymentTypeEnum, string> = {
  [IobEmploymentTypeEnum.SALARIED]: 'Wage & Salary Earners',
  [IobEmploymentTypeEnum.SELF_EMPLOYED]: 'Professional & Self Employed',
  [IobEmploymentTypeEnum.RETIRED]: 'Retired Persons',
  [IobEmploymentTypeEnum.HOUSEWIFE]: 'House Wives',
  [IobEmploymentTypeEnum.UNEMPLOYED]: 'Others Individuals',
  [IobEmploymentTypeEnum.STUDENT]: 'Others Individuals',
};

const VKYC_STATUS_MAPPING: Record<
  string,
  {
    status: IobStatusEnum;
    subStatus: IobSubStatusEnum;
    metaUpdates?: Partial<IobCustomerDetailMetaType>;
  }
> = {
  'vcip done': {
    status: IobStatusEnum.APPLICATION_SUBMITTED,
    subStatus: IobSubStatusEnum.APPLICATION_DECISION_PENDING,
    metaUpdates: { vkycApprovedAt: DateTime.local() },
  },
  'application approved': {
    status: IobStatusEnum.APPLICATION_SUBMITTED,
    subStatus: IobSubStatusEnum.APPLICATION_DECISION_PENDING,
    metaUpdates: { vkycApprovedAt: DateTime.local() },
  },
  'vcip rejected': {
    status: IobStatusEnum.APPLICATION_REJECTED,
    subStatus: IobSubStatusEnum.VKYC_REJECT,
  },
  'video call pending': {
    status: IobStatusEnum.VIDEO_KYC,
    subStatus: IobSubStatusEnum.RETRY_VKYC,
  },
  'review pending by bank official': {
    status: IobStatusEnum.VIDEO_KYC,
    subStatus: IobSubStatusEnum.VKYC_DECISION_PENDING,
  },
};

class IobVCIPService {
  public async handleVkycData(iobCustomerDetail: IobCustomerDetail): Promise<void> {
    const aadharEkycRequestResponseLogs = await IobRequestResponseLog.query()
      .where({
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.AADHAAR_VALIDATION_EKYC,
      })
      .andWhereRaw(`${IobRequestResponseLog.queryColumn('response')}->>'responseMessage' = 'Approved'`)
      .orderBy('createdAt', 'desc')
      .first();

    const aadhaarEkycResponse = aadharEkycRequestResponseLogs?.response as AadhaarEkycResponseDataType;

    const aadhaarAddressParts = [
      aadhaarEkycResponse?.address?.house,
      aadhaarEkycResponse?.address?.street,
      aadhaarEkycResponse?.address?.state,
      aadhaarEkycResponse?.address?.country,
      aadhaarEkycResponse?.address?.pincode,
    ].filter((part) => part && part.trim() !== '');

    const aadhaarAddress = aadhaarAddressParts.join(',').slice(0, 100);

    const addressPincode = iobCustomerDetail.permanentAddress?.pincode;
    let cityCode;
    if (addressPincode) {
      cityCode = await IobMasterService.getIobCityCode(addressPincode);
    }

    let applicationReferenceNo = iobCustomerDetail.meta?.applicationReferenceNo;

    if (!applicationReferenceNo) {
      applicationReferenceNo = `NOVIO${iobCustomerDetail.id}`;

      await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
        meta: Object.assign(iobCustomerDetail.meta ?? {}, { applicationReferenceNo }),
      });
      await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
        meta: IobHelper.buildNovioMeta(Object.assign(iobCustomerDetail.meta ?? {}, { applicationReferenceNo })),
      });
    }

    const vkycRequestData: VkycDataRequestDataType = {
      applicationReferenceNo,
      serviceType: 'CREDIT CARD',
      customerMobileNumber: String(iobCustomerDetail.mobile),
      email: iobCustomerDetail.email,
      isIndividual: 'Y',
      customerName: {
        title: iobCustomerDetail?.gender === GenderEnum.MALE ? 'MR' : 'MRS',
        firstName: this.sanitizeNameField(iobCustomerDetail.firstName as string),
        middleName: this.sanitizeNameField(iobCustomerDetail.middleName as string),
        lastName: this.sanitizeNameField(iobCustomerDetail.lastName as string),
        nameAsPerPan: this.sanitizeNameField(iobCustomerDetail.fullName as string),
        nameAsperAadhar: this.sanitizeNameField((aadhaarEkycResponse?.name as string) || ''),
        gender: iobCustomerDetail.gender === GenderEnum.MALE ? 'Male' : 'Female',
        dateOfBirth: iobCustomerDetail.birthDate.toFormat('dd/MM/yyyy'),
      },
      fatherName: this.sanitizeNameField(iobCustomerDetail.fatherName as string),
      motherName: this.sanitizeNameField(iobCustomerDetail.motherName as string),
      maritalStatus: iobCustomerDetail.maritalStatus,
      occupation: OCCUPATION_CODE_MAP[iobCustomerDetail.employmentType],
      annualIncome: iobCustomerDetail.annualIncome
        ? String(iobCustomerDetail.annualIncome)
        : iobCustomerDetail.monthlySalary
        ? String(iobCustomerDetail.monthlySalary * 12)
        : '1',
      customerPermanentAddress: {
        address1: this.sanitizeAddressField(iobCustomerDetail.permanentAddress?.addressLine1 ?? ''),
        address2: this.sanitizeAddressField(iobCustomerDetail.permanentAddress?.addressLine2 ?? ''),
        city: this.sanitizeAddressField(iobCustomerDetail.permanentAddress?.city ?? ''),
        state: this.sanitizeAddressField(iobCustomerDetail.permanentAddress?.state ?? ''),
        country: 'India',
        pincode: iobCustomerDetail.permanentAddress?.pincode ?? '',
      },
      customerCommunicationAddress: {
        address1: this.sanitizeAddressField(iobCustomerDetail.permanentAddress?.addressLine1 ?? ''),
        address2: this.sanitizeAddressField(iobCustomerDetail.permanentAddress?.addressLine2 ?? ''),
        city: this.sanitizeAddressField(iobCustomerDetail.permanentAddress?.city ?? ''),
        state: this.sanitizeAddressField(iobCustomerDetail.permanentAddress?.state ?? ''),
        country: 'India',
        pincode: iobCustomerDetail.permanentAddress?.pincode ?? '',
        sameAsPermanentAddress: 'Y',
      },
      panNo: iobCustomerDetail.pan,
      isNSDLVarified: 'Y',
      aadharDetails: {
        name: this.sanitizeNameField((aadhaarEkycResponse?.name as string) || ''),
        refNumber: iobCustomerDetail.meta?.aadhaarReferenceNumber as string,
        dob: aadhaarEkycResponse?.dateOfBirth
          ? DateTime.fromFormat(aadhaarEkycResponse.dateOfBirth, 'dd-MM-yyyy').toFormat('dd/MM/yyyy')
          : '',
        address: this.sanitizeAddressField(aadhaarAddress),
        txnno: aadhaarEkycResponse?.kycTransactionId || '',
        photobase64: aadhaarEkycResponse?.photo || '',
      },
      cityCode: cityCode || '',
      countryCode: '95',
      residingCountry: '95',
      residingGeography: '33',
      networth: iobCustomerDetail.annualIncome
        ? String(iobCustomerDetail.annualIncome)
        : iobCustomerDetail.monthlySalary
        ? String(iobCustomerDetail.monthlySalary * 12)
        : '1',
      nre: 'Non NRE',
      politicallyExposedPerson: 'N',
      relatedToPEPerson: 'N',
      monthlyIncome: iobCustomerDetail.monthlySalary
        ? String(iobCustomerDetail.monthlySalary)
        : iobCustomerDetail.annualIncome
        ? String(Math.floor(iobCustomerDetail.annualIncome / 12))
        : '1',
      isExisting: 'N',
      ckycDetails: {
        isCkycDone: 'N',
      },
      nationality: 'Indian',
      modeOfACopening: 'Online',
      spouseName: this.sanitizeNameField((iobCustomerDetail.spouseName as string) || ''),
    };

    let response;
    let responseTime;

    try {
      const vkycDataService = new VkycDataService();
      const vkycDataResponse = await vkycDataService.call(vkycRequestData);

      await IobRequestResponseLog.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        request: vkycRequestData,
        ...vkycDataResponse,
        step: IobApiStepEnum.VKYC_DATA,
      });

      response = vkycDataResponse?.response;
      responseTime = vkycDataResponse?.responseTime;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.VKYC_DATA,
        request: vkycRequestData,
        error,
      });
    }

    const isSuccessResponse =
      response?.status?.toLowerCase() === 'success' &&
      response?.responseCode === '00' &&
      response?.referenceNumber &&
      response?.token;

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.VKYC_DATA],
      status: isSuccessResponse ? 'success' : 'error',
      responseTime,
      response,
    });

    const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.VKYC_DATA);

    if (!isSuccessResponse) {
      const eventData = {
        customerId: iobCustomerDetail.customerId,
        apiStatus: 'failure',
        screenName: CustomerScreenEnum.IOB_VKYC_SCREEN,
        failedReason: response?.responseMessage || 'Failed to submit VKYC data',
        retryCount,
      };

      IobHelper.emitApiEvent({
        clevertapEventName: CleverTapEventEnum.IOB_VKYC_DATA_API,
        mixpanelEventName: MixPanelEventsEnum.IOB_VKYC_DATA_API,
        eventData,
      });

      throw new UnProcessableException(
        'We couldn’t process your Video KYC request at the moment. Please try again in a few minutes.',
      );
    }

    await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
      meta: Object.assign(iobCustomerDetail.meta ?? {}, {
        vkycReferenceNo: response?.referenceNumber,
        vkycToken: response?.token,
      }),
    });
    await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
      meta: IobHelper.buildNovioMeta(
        Object.assign(iobCustomerDetail.meta ?? {}, {
          vkycReferenceNo: response?.referenceNumber,
          vkycToken: response?.token,
        }),
      ),
    });

    const eventData = {
      customerId: iobCustomerDetail.customerId,
      apiStatus: 'success',
      screenName: CustomerScreenEnum.IOB_VKYC_SCREEN,
      retryCount,
    };

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_VKYC_DATA_API,
      mixpanelEventName: MixPanelEventsEnum.IOB_VKYC_DATA_API,
      eventData,
    });
  }

  public async callVkycAuth(iobCustomerDetail: IobCustomerDetail): Promise<{ vkycUrl: string }> {
    await iobCustomerDetail.refresh();

    const data: VkycAuthRequestDataType = {
      referenceNo: iobCustomerDetail.meta?.vkycReferenceNo as string,
      token: iobCustomerDetail.meta?.vkycToken as string,
    };

    let response;
    let responseTime;

    try {
      const vkycAuthService = new VkycAuthService();
      const vkycAuthResponse = await vkycAuthService.call(data);

      await IobRequestResponseLog.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        request: data,
        ...vkycAuthResponse,
        step: IobApiStepEnum.VKYC_AUTH,
      });

      response = vkycAuthResponse?.response;
      responseTime = vkycAuthResponse?.responseTime;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.VKYC_AUTH,
        request: data,
        error,
      });
    }

    const isSuccessResponse =
      response?.status?.toLowerCase() === 'success' && response?.responseCode === '00' && response?.encryptedUrl;

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.VKYC_AUTH],
      status: isSuccessResponse ? 'success' : 'error',
      responseTime,
      response,
    });

    const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.VKYC_AUTH);

    if (!isSuccessResponse) {
      const eventData = {
        customerId: iobCustomerDetail.customerId,
        apiStatus: 'failure',
        screenName: CustomerScreenEnum.IOB_VKYC_SCREEN,
        failedReason: response?.responseMessage || 'vkyc auth api failed',
        retryCount,
      };

      IobHelper.emitApiEvent({
        clevertapEventName: CleverTapEventEnum.IOB_VKYC_AUTH_API,
        mixpanelEventName: MixPanelEventsEnum.IOB_VKYC_AUTH_API,
        eventData,
      });

      throw new UnProcessableException('Failed to generate vkyc url. Please try again.');
    }

    await IobHelper.updateWithTimeline(
      iobCustomerDetail,
      {
        meta: Object.assign(iobCustomerDetail.meta ?? {}, {
          vkycLinkGeneratedAt: DateTime.local(),
          vkycUrl: response?.encryptedUrl,
        }),
      },
      {
        status: IobStatusEnum.VIDEO_KYC,
        subStatus: IobSubStatusEnum.VKYC_IN_PROGRESS,
      },
    );
    await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
      meta: IobHelper.buildNovioMeta(
        Object.assign(iobCustomerDetail.meta ?? {}, {
          vkycLinkGeneratedAt: DateTime.local(),
          vkycUrl: response?.encryptedUrl,
        }),
      ),
    });

    const eventData = {
      customerId: iobCustomerDetail.customerId,
      apiStatus: 'success',
      screenName: CustomerScreenEnum.IOB_VKYC_SCREEN,
      retryCount,
    };

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_VKYC_AUTH_API,
      mixpanelEventName: MixPanelEventsEnum.IOB_VKYC_AUTH_API,
      eventData,
    });

    await IobHelper.sendApiEvent({
      clevertapEventName: CleverTapEventEnum.CT_BANKING_ONBOARDING_VKYC_WEBLINKS,
      mixpanelEventName: MixPanelEventsEnum.MP_BANKING_ONBOARDING_VKYC_WEBLINKS,
      eventData: {
        customerId: iobCustomerDetail.customerId,
        cardName: iobCustomerDetail.cardName,
        screenName: CustomerScreenEnum.IOB_VKYC_SCREEN,
      },
    });

    return {
      vkycUrl: response?.encryptedUrl as string,
    };
  }

  public async handleVkycStatus(iobCustomerDetail: IobCustomerDetail): Promise<void> {
    if (iobCustomerDetail.meta?.vkycApprovedAt) {
      return;
    }

    const vkycToken = iobCustomerDetail.meta?.vkycToken as string;
    const vkycReferenceNo = iobCustomerDetail.meta?.vkycReferenceNo as string;

    if (!vkycToken || !vkycReferenceNo) {
      throw new Error('VKYC not initiated for this customer.');
    }

    const requestData: VkycAuthRequestDataType = {
      referenceNo: vkycReferenceNo,
      token: vkycToken,
    };

    let response;
    let responseTime;

    try {
      const vkycStatusService = new VkycStatusService();
      const vkycStatusResponse = await vkycStatusService.call(requestData);

      await IobRequestResponseLog.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        request: requestData,
        ...vkycStatusResponse,
        step: IobApiStepEnum.VKYC_STATUS,
      });

      response = vkycStatusResponse?.response;
      responseTime = vkycStatusResponse?.responseTime;
    } catch (error) {
      await IobHelper.storeErrorLog({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.VKYC_STATUS,
        request: requestData,
        error,
      });
    }

    const vkycStatus = response?.status?.toLowerCase()?.trim();

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.VKYC_STATUS],
      status: response?.responseCode === '00' ? 'success' : 'error',
      responseTime,
      response,
    });

    let statusMapping;

    if (vkycStatus && response?.responseCode === '00') {
      statusMapping = VKYC_STATUS_MAPPING[vkycStatus];

      if (statusMapping) {
        const updateData = {
          meta: Object.assign(iobCustomerDetail.meta ?? {}, statusMapping.metaUpdates ?? {}),
          ...(statusMapping.status === IobStatusEnum.APPLICATION_REJECTED ? { rejectedDate: DateTime.now() } : {}),
        };

        await iobCustomerDetail.refresh();

        if (
          [
            IobStatusEnum.APPLICATION_REJECTED,
            IobStatusEnum.CARD_ISSUED,
            IobStatusEnum.FD_TIMELINE_EXPIRED,
            IobStatusEnum.TIMELINE_EXCEEDED,
          ].includes(iobCustomerDetail.status as IobStatusEnum)
        ) {
          throw new Error("can't update VKYC status for lead in this status - " + iobCustomerDetail.status);
        }

        if (!iobCustomerDetail.meta?.fdPaymentSuccessAt) {
          throw new Error('No payment found');
        }

        await IobHelper.updateWithTimeline(iobCustomerDetail, updateData, {
          status: statusMapping.status,
          subStatus: statusMapping.subStatus,
        });

        try {
          await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
            ...(statusMapping.status === IobStatusEnum.APPLICATION_REJECTED ? { rejectedDate: DateTime.now() } : {}),
          });
        } catch (error) {
          MonitoringService.logMetric({
            code: MonitoringCode.IOB_NOVIO_SYNC_VKYC_STATUS_REJECT,
            status: 'error',
            error: { message: error instanceof Error ? error.message : String(error) },
            attributes: { customerId: iobCustomerDetail.customerId },
          });
        }
        if (statusMapping.metaUpdates) {
          await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, {
            meta: IobHelper.buildNovioMeta(updateData.meta),
          });
        }

        if (statusMapping.status === IobStatusEnum.APPLICATION_REJECTED) {
          await IobCustomerService.initiateRefund(iobCustomerDetail);
        }
      }
    }

    const rejectReason =
      statusMapping?.status === IobStatusEnum.APPLICATION_REJECTED ? response?.responseMessage || '' : '';

    const retryCount = await IobHelper.getRetryCount(iobCustomerDetail.id, IobApiStepEnum.VKYC_STATUS);

    const eventData = {
      customerId: iobCustomerDetail.customerId,
      apiStatus: response?.responseCode === '00' ? 'success' : 'failure',
      screenName: CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN,
      retryCount,
      ...(rejectReason ? { rejectReason } : {}),
    };

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_VKYC_STATUS_API,
      mixpanelEventName: MixPanelEventsEnum.IOB_VKYC_STATUS_API,
      eventData,
    });

    const screenName =
      statusMapping?.status === IobStatusEnum.APPLICATION_REJECTED
        ? CustomerScreenEnum.IOB_REJECTION_SCREEN
        : statusMapping?.status === IobStatusEnum.APPLICATION_SUBMITTED
        ? CustomerScreenEnum.IOB_APPLICATION_SUBMITTED_SCREEN
        : statusMapping?.status === IobStatusEnum.VIDEO_KYC && statusMapping?.subStatus === IobSubStatusEnum.RETRY_VKYC
        ? CustomerScreenEnum.IOB_VKYC_RETRY_SCREEN
        : CustomerScreenEnum.IOB_VKYC_SCREEN;

    IobHelper.sendApiEvent({
      clevertapEventName: CleverTapEventEnum.VKYC_STATUS,
      mixpanelEventName: MixPanelEventsEnum.VKYC_STATUS,
      appsFlyEventName: AppsFlyerEventEnum.VKYC_STATUS,
      eventData: {
        customerId: iobCustomerDetail.customerId,
        cardName: iobCustomerDetail.cardName,
        screenName: screenName,
        vkycStatus: vkycStatus || '',
        description: response?.responseMessage || '',
        ...(rejectReason ? { rejectReason } : {}),
      },
    });

    if (statusMapping?.status === IobStatusEnum.APPLICATION_SUBMITTED) {
      IobHelper.sendApiEvent({
        clevertapEventName: CleverTapEventEnum.CT_VKYC_SUCCESS,
        mixpanelEventName: MixPanelEventsEnum.MP_VKYC_SUCCESS,
        eventData: {
          customerId: iobCustomerDetail.customerId,
          cardName: iobCustomerDetail.cardName,
          screenName: screenName,
        },
      });
    }
  }

  public sanitizeAddressField(address: string | undefined): string {
    if (!address) {
      return '';
    }

    return address
      .replace(/[^a-zA-Z0-9 ,\/-]/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/^[,\/-]+|[,\/-]+$/g, '')
      .trim();
  }

  public sanitizeNameField(name: string | undefined): string {
    if (!name) {
      return '';
    }

    return name
      .replace(/[^a-zA-Z ]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
}

export default new IobVCIPService();
