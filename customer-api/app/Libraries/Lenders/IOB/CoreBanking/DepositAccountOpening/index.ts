import Base from '../Base';
import Validator from './Validator';
import { IOB_TOKEN_SCOPES, IOB_TOKEN_ENDPOINTS, IOB_API_ENDPOINTS } from '../../contracts/constant';
import { IobTokenStepEnum } from '../../contracts/enum';

// Internal Request Data Type
export type DepositAccountOpeningRequestDataType = {
  requestUuid: string;
  channelId: string;
  // Customer Info
  customerId: string;
  // Account Info
  schemeCode: string;
  schemeType: string;
  accountCurrency?: string;
  accountName: string;
  accountShortName: string;
  accountStmtMode?: string;
  despatchMode?: string;
  // Deposit Info
  initialDepositAmount: string;
  initialDepositCurrency?: string;
  depositTermDays: string;
  depositTermMonths: string;
  // Repay Account
  repayAccountId: string;
  // Renewal Details
  autoCloseOnMaturityFlag?: string;
  autoRenewalFlag?: string;
  // Transaction Details
  transactionType?: string;
  transactionSubType?: string;
  debitAccountId: string;
  // Nominee Info (optional)
  nomineeRegNum?: string;
  nomineeName?: string;
  nomineeRelationType?: string;
  nomineeAddr1?: string;
  nomineeAddr2?: string;
  nomineeAddr3?: string;
  nomineeCity?: string;
  nomineeStateProv?: string;
  nomineePostalCode?: string;
  nomineeCountry?: string;
  nomineeMinorFlag?: string;
  nomineeBirthDate?: string;
  nomineePercent?: string;
  // Guardian Info (for minor nominee)
  guardianCode?: string;
  guardianName?: string;
  guardianAddr1?: string;
  guardianAddr2?: string;
  guardianAddr3?: string;
  guardianCity?: string;
  guardianStateProv?: string;
  guardianPostalCode?: string;
  guardianCountry?: string;
  // Custom Data
  solId: string;
  xferIndCode?: string;
  tranCreMode?: string;
  intRateCode: string;
  modeOfOperation?: string;
};

// API Request Data Type (complex nested structure)
type DepositAccountOpeningApiRequestDataType = {
  RequestUUID: string;
  ChannelId: string;
  Body: {
    TDAcctAddRequest: Record<string, unknown>;
  };
};

// Internal Response Data Type
export type DepositAccountOpeningResponseDataType = {
  // Header
  requestUuid: string;
  channelId: string;
  status: string;
  // Error fields (for failure response)
  errorCode?: string;
  errorDescription?: string;
  // Account Info
  accountId: string;
  accountCurrency: string;
  // Custom Data
  solId: string;
  transactionId: string;
  error?: string;
  message?: string;
  httpCode?: number;
  reasonCode?: string;
};

// API Response Data Type
type DepositAccountOpeningApiResponseDataType = {
  Header?: {
    RequestUUID: string;
    ChannelId: string;
    status: string;
  };
  Body?: Array<{
    TDAcctAddRs: {
      TDAcctId: {
        AcctId: string;
        AcctCurr: string;
      };
    };
    TDAcctAdd_CustomData: {
      SOLID: string;
      TRAN_ID: string;
    };
  }>;
  // Error response fields
  code?: string;
  status?: string;
  description?: string;
  error?: string;
  message?: string;
  httpCode?: number;
  reasonCode?: string;
};

export default class DepositAccountOpeningService extends Base<
  DepositAccountOpeningRequestDataType,
  DepositAccountOpeningApiRequestDataType,
  DepositAccountOpeningApiResponseDataType,
  DepositAccountOpeningResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<
    keyof DepositAccountOpeningRequestDataType,
    keyof DepositAccountOpeningApiRequestDataType
  > {
    return {
      requestUuid: 'RequestUUID',
      channelId: 'ChannelId',
    } as Record<keyof DepositAccountOpeningRequestDataType, keyof DepositAccountOpeningApiRequestDataType>;
  }

  public responseKeyMap(): Record<
    keyof DepositAccountOpeningApiResponseDataType,
    keyof DepositAccountOpeningResponseDataType
  > {
    return {
      Header: 'status',
      Body: 'accountId',
      error: 'error',
      message: 'message',
      httpCode: 'httpCode',
      reasonCode: 'reasonCode',
    } as Record<keyof DepositAccountOpeningApiResponseDataType, keyof DepositAccountOpeningResponseDataType>;
  }

  /**
   * Token scope for Deposit Account Opening: "DepositAccountOpening"
   */
  public get tokenScope(): string {
    return IOB_TOKEN_SCOPES.DEPOSIT_ACCOUNT_OPENING;
  }

  /**
   * Token endpoint for Deposit Account Opening
   */
  public get tokenEndpointPath(): string {
    return IOB_TOKEN_ENDPOINTS.DEPOSIT_ACCOUNT_OPENING;
  }

  /**
   * Token step for logging
   */
  public get tokenStepEnum(): IobTokenStepEnum {
    return IobTokenStepEnum.DEPOSIT_ACCOUNT_OPENING_TOKEN;
  }

  /**
   * API endpoint for Deposit Account Opening
   */
  public get serviceEndpoint(): string {
    return IOB_API_ENDPOINTS.DEPOSIT_ACCOUNT_OPENING;
  }

  public get defaultRequestData(): Partial<DepositAccountOpeningRequestDataType> {
    return {
      accountCurrency: 'INR',
      initialDepositCurrency: 'INR',
      accountStmtMode: 'N',
      despatchMode: 'N',
      autoCloseOnMaturityFlag: 'N',
      autoRenewalFlag: 'U',
      transactionType: 'T',
      transactionSubType: 'CI',
      xferIndCode: 'O',
      tranCreMode: 'O',
      modeOfOperation: 'SO',
      nomineeCountry: 'IN',
      guardianCountry: 'IN',
    };
  }

  private buildNomineeInfo(data: DepositAccountOpeningRequestDataType): Record<string, unknown> | null {
    if (!data.nomineeName) {
      return null;
    }

    const nomineeInfo: Record<string, unknown> = {
      RegNum: data.nomineeRegNum || '',
      NomineeName: data.nomineeName,
      RelType: data.nomineeRelationType || '',
      NomineeContactInfo: {
        PostAddr: {
          Addr1: data.nomineeAddr1 || '',
          Addr2: data.nomineeAddr2 || '',
          Addr3: data?.nomineeAddr3,
          City: data.nomineeCity || '',
          StateProv: data.nomineeStateProv || '',
          PostalCode: data.nomineePostalCode || '',
          Country: data.nomineeCountry || 'IN',
        },
      },
      NomineeMinorFlg: data.nomineeMinorFlag || 'N',
      NomineeBirthDt: data.nomineeBirthDate || '',
      NomineePercent: {
        value: data.nomineePercent || '100.0',
      },
    };

    // Add guardian info if nominee is minor
    if (data.nomineeMinorFlag === 'Y' && data.guardianName) {
      nomineeInfo.GuardianInfo = {
        GuardianCode: data.guardianCode || 'O',
        GuardianName: data.guardianName,
        GuardianContactInfo: {
          PostAddr: {
            Addr1: data.guardianAddr1 || '',
            Addr2: data.guardianAddr2 || '',
            Addr3: data?.guardianAddr3,
            City: data.guardianCity || '',
            StateProv: data.guardianStateProv || '',
            PostalCode: data.guardianPostalCode || '',
            Country: data.guardianCountry || 'IN',
          },
        },
      };
    }

    return nomineeInfo;
  }

  public processRequestBeforeQuery(data: Partial<DepositAccountOpeningApiRequestDataType>): Record<string, unknown> {
    const originalData = data as unknown as DepositAccountOpeningRequestDataType;

    const tdAcctAddRq: Record<string, unknown> = {
      CustId: {
        CustId: originalData.customerId,
      },
      TDAcctId: {
        AcctType: {
          SchmCode: originalData.schemeCode,
          SchmType: originalData.schemeType,
        },
        AcctCurr: originalData.accountCurrency || 'INR',
      },
      TDAcctGenInfo: {
        AcctName: originalData.accountName,
        AcctShortName: originalData.accountShortName,
        AcctStmtMode: originalData.accountStmtMode || 'N',
        DespatchMode: originalData.despatchMode || 'N',
      },
      InitialDeposit: {
        amountValue: originalData.initialDepositAmount,
        currencyCode: originalData.initialDepositCurrency || 'INR',
      },
      DepositTerm: {
        Months: originalData.depositTermMonths,
        Days: originalData.depositTermDays || '0',
      },
      RepayAcctId: {
        AcctId: originalData.repayAccountId,
      },
      RenewalDtls: {
        AutoCloseOnMaturityFlg: originalData.autoCloseOnMaturityFlag || 'N',
        AutoRenewalflg: originalData.autoRenewalFlag || 'U',
      },
      TrnDtls: {
        TrnType: originalData.transactionType || 'T',
        TrnSubType: originalData.transactionSubType || 'CI',
        DebitAcctId: {
          AcctId: originalData.debitAccountId,
        },
      },
    };

    // Add nominee info if present
    const nomineeInfo = this.buildNomineeInfo(originalData);
    if (nomineeInfo) {
      tdAcctAddRq.NomineeInfoRec = nomineeInfo;
    }

    return {
      RequestUUID: originalData.requestUuid,
      ChannelId: originalData.channelId,
      Body: {
        TDAcctAddRequest: {
          TDAcctAddRq: tdAcctAddRq,
          TDAcctAdd_CustomData: {
            SOLID: originalData.solId,
            XFERINDCODE: originalData.xferIndCode || 'O',
            CHANNELID: 'TBK',
            TRANCREMODE: originalData.tranCreMode || 'O',
            INT_RATECODE: originalData.intRateCode,
            AutoRenewalFlg: originalData.autoRenewalFlag || 'U',
            MODEOFOPRTN: originalData.modeOfOperation || 'SO',
          },
        },
      },
    };
  }

  public transposeRequest(
    data: Partial<DepositAccountOpeningRequestDataType>,
  ): Partial<DepositAccountOpeningApiRequestDataType> {
    return data as unknown as Partial<DepositAccountOpeningApiRequestDataType>;
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    const apiResponse = data as DepositAccountOpeningApiResponseDataType;

    // Check if it's an error response
    if (apiResponse.status === 'Failure' || apiResponse.code) {
      return {
        status: apiResponse.status || 'Failure',
        errorCode: apiResponse.code || '',
        errorDescription: apiResponse.description || '',
      };
    }

    const header = apiResponse.Header;
    const body = apiResponse.Body?.[0];
    const tdAcctAddRs = body?.TDAcctAddRs;
    const customData = body?.TDAcctAdd_CustomData;

    return {
      // Header
      requestUuid: header?.RequestUUID || '',
      channelId: header?.ChannelId || '',
      status: header?.status || '',
      // Account Info
      accountId: tdAcctAddRs?.TDAcctId?.AcctId || '',
      accountCurrency: tdAcctAddRs?.TDAcctId?.AcctCurr || '',
      // Custom Data
      solId: customData?.SOLID || '',
      transactionId: customData?.TRAN_ID || '',
      error: apiResponse.error,
      message: apiResponse.message,
      httpCode: apiResponse.httpCode,
      reasonCode: apiResponse.reasonCode,
    };
  }

  public transposeResponse(data: Record<string, unknown>): Partial<DepositAccountOpeningResponseDataType> {
    return data as Partial<DepositAccountOpeningResponseDataType>;
  }
}
