import Utils from 'App/Utils/Utils';
import Base from '../Base';
import Validator from './Validator';

type SbmBurnListType = {
  mobile_number: string;
  reward_burn: number;
};

export type RewardsBurnRequestDataType = {
  burnList: SbmBurnListType[];
  burnDate: string;
};

type RewardsBurnApiRequestDataType = {
  burn_list: SbmBurnListType[];
  burn_date: string;
};

type RewardsBurnApiResponseDataType = {
  message: string;
  success_count: number;
  failed_count: number;
  failed_records: Record<string, unknown>[];
};

export type RewardsBurnResponseDataType = {
  message: string;
  successCount: number;
  failedCount: number;
  failedRecords: Record<string, unknown>[];
};

export class RewardsBurn extends Base<
  RewardsBurnRequestDataType,
  RewardsBurnApiRequestDataType,
  RewardsBurnApiResponseDataType,
  RewardsBurnResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return Utils.isProduction()
      ? '/sbm_smt_prd/api/banking/sbm/credit_card/CRE/rewards/burn'
      : '/sbm_smt_uat/api/banking/sbm/credit_card/CRE/rewards/burn';
  }

  public requestKeyMap(): Record<keyof RewardsBurnRequestDataType, keyof RewardsBurnApiRequestDataType> {
    return {
      burnList: 'burn_list',
      burnDate: 'burn_date',
    };
  }

  public responseKeyMap(): Record<keyof RewardsBurnApiResponseDataType, keyof RewardsBurnResponseDataType> {
    return {
      message: 'message',
      success_count: 'successCount',
      failed_count: 'failedCount',
      failed_records: 'failedRecords',
    };
  }

  public transposeRequest(data: Partial<RewardsBurnRequestDataType>): Partial<RewardsBurnApiRequestDataType> {
    return Utils.toSnakeCase(data);
  }
}
