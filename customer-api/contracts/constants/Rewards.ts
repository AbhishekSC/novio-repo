import { RewardsCategoryFilterType } from 'Contracts/types/Reward';

import {
  EdenRedErrorCategoryEnum,
  EdenRedErrorCodeEnum,
  HttpStatusEnum,
  RewardsCategoryFilterEnum,
} from 'Contracts/enums/Rewards';

type EdenRedErrorCodeMappingType = {
  [key in EdenRedErrorCodeEnum]: {
    [string: string]: {
      errorCode: EdenRedErrorCodeEnum;
      httpStatus: HttpStatusEnum;
      message: string;
      category: EdenRedErrorCategoryEnum;
    };
  };
};

export const RewardsCategoryFilterMap: RewardsCategoryFilterType = [
  {
    name: 'All',
    value: RewardsCategoryFilterEnum.ALL,
  },
  {
    name: 'Shopping',
    value: RewardsCategoryFilterEnum.SHOPPING,
  },
  {
    name: 'Eligible as per nCoins',
    value: RewardsCategoryFilterEnum.ELIGIBLE_AS_PER_NCOINS,
  },
  {
    name: 'Grocery',
    value: RewardsCategoryFilterEnum.GROCERY,
  },
  {
    name: 'Entertainment',
    value: RewardsCategoryFilterEnum.ENTERTAINMENT,
  },
  {
    name: 'Food',
    value: RewardsCategoryFilterEnum.FOOD,
  },
  {
    name: 'Travel',
    value: RewardsCategoryFilterEnum.TRAVEL,
  },
  {
    name: 'Movie',
    value: RewardsCategoryFilterEnum.MOVIE,
  },
  {
    name: 'Online Food & Beverage',
    value: RewardsCategoryFilterEnum.ONLINE_FOOD_BEVERAGE,
  },
  {
    name: 'Grocery Dept. Stores',
    value: RewardsCategoryFilterEnum.GROCERY_DEPT_STORES,
  },
];

export const EdenRedErrorCodeMapping: EdenRedErrorCodeMappingType = {
  [EdenRedErrorCodeEnum.ERV1001]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERV1001,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'Internal authorization failed',
      category: EdenRedErrorCategoryEnum.A,
    },
    [HttpStatusEnum.UNAUTHORIZED]: {
      errorCode: EdenRedErrorCodeEnum.ERV1001,
      httpStatus: HttpStatusEnum.UNAUTHORIZED,
      message: 'Missing, invalid or expired token. To fix, you should re-authenticate the user',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERV1002]: {
    [HttpStatusEnum.NOT_FOUND]: {
      errorCode: EdenRedErrorCodeEnum.ERV1002,
      httpStatus: HttpStatusEnum.NOT_FOUND,
      message: 'There is a system error ERV1002 Please contact Ticket Xpress operator',
      category: EdenRedErrorCategoryEnum.B,
    },
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERV1002,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'There is a system error ERV1002 Please contact Ticket Xpress operator',
      category: EdenRedErrorCategoryEnum.B,
    },
  },
  [EdenRedErrorCodeEnum.ERV1003]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERV1003,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'Internal Administration Error',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERV1004]: {
    [HttpStatusEnum.BAD_REQUEST]: {
      errorCode: EdenRedErrorCodeEnum.ERV1004,
      httpStatus: HttpStatusEnum.BAD_REQUEST,
      message: 'Feature not available',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERV1005]: {
    [HttpStatusEnum.BAD_REQUEST]: {
      errorCode: EdenRedErrorCodeEnum.ERV1005,
      httpStatus: HttpStatusEnum.BAD_REQUEST,
      message: 'Feature for Product Class does not exist',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERV1006]: {
    [HttpStatusEnum.NOT_FOUND]: {
      errorCode: EdenRedErrorCodeEnum.ERV1006,
      httpStatus: HttpStatusEnum.NOT_FOUND,
      message: 'The requested resource is not found',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERV1100]: {
    [HttpStatusEnum.BAD_REQUEST]: {
      errorCode: EdenRedErrorCodeEnum.ERV1100,
      httpStatus: HttpStatusEnum.BAD_REQUEST,
      message: 'BAD REQUEST',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERV1109]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERV1109,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'There is a system error ERV1109. Please contact Ticket Xpress operator.',
      category: EdenRedErrorCategoryEnum.B,
    },
  },
  [EdenRedErrorCodeEnum.ERV1200]: {
    [HttpStatusEnum.BAD_REQUEST]: {
      errorCode: EdenRedErrorCodeEnum.ERV1200,
      httpStatus: HttpStatusEnum.BAD_REQUEST,
      message: 'Invalid request value',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0001]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0001,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'There is a system error ERVMA0001 Please contact Ticket Xpress operator',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0002]: {
    [HttpStatusEnum.BAD_REQUEST]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0002,
      httpStatus: HttpStatusEnum.BAD_REQUEST,
      message: 'Request item does not exist',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0003]: {
    [HttpStatusEnum.BAD_REQUEST]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0003,
      httpStatus: HttpStatusEnum.BAD_REQUEST,
      message: 'Wrong Input of the activation_date',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0004]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0004,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'There is a system error ERVMA0004. Please contact Ticket Xpress operator',
      category: EdenRedErrorCategoryEnum.C,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0005]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0005,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'There is a system error ERVMA0005. Please contact Ticket Xpress operator',
      category: EdenRedErrorCategoryEnum.C,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0006]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0006,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'There is a system error ERVMA0006. Please contact Ticket Xpress operator',
      category: EdenRedErrorCategoryEnum.C,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0007]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0007,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'There is a system error ERVMA0007. Please contact Ticket Xpress operator',
      category: EdenRedErrorCategoryEnum.C,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0008]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0008,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'There is a system error ERVMA0008. Please contact Ticket Xpress operator',
      category: EdenRedErrorCategoryEnum.C,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0010]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0010,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'Insufficient inventory',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0011]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0011,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'There is a system error ERVMA0011. Please contact Ticket Xpress operator',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0012]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0012,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'There is a system error ERVMA0012. Please contact Ticket Xpress operator',
      category: EdenRedErrorCategoryEnum.C,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0020]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0020,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'The accumulated total quantity has exceeded the max quantity limit in the quotation',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0021]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0021,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'There is a system error ERVMA0021. Please contact Ticket Xpress operator',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0029]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0029,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'There is a system error ERVMA0029. Please contact Ticket Xpress operator',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0030]: {
    [HttpStatusEnum.BAD_REQUEST]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0030,
      httpStatus: HttpStatusEnum.BAD_REQUEST,
      message: 'The voucher settlement net quantity is higher than the maximum allowed quantity',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0032]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0032,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'Wrong Input of the Product Code',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0033]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0033,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'There is a system error ERVMA0033. Please contact Ticket Xpress operator',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0035]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0035,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'Wrong Input of the Order Number',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0036]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0036,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'Invalid available quantity',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0037]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0037,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'There is a system error ERVMA0037. Please contact Ticket Xpress operator',
      category: EdenRedErrorCategoryEnum.E,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0038]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0038,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'There is a system error ERVMA0038. Please contact Ticket Xpress operator',
      category: EdenRedErrorCategoryEnum.B,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0039]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0039,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'There is a system error ERVMA0039. Please contact Ticket Xpress operator',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0047]: {
    [HttpStatusEnum.BAD_REQUEST]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0047,
      httpStatus: HttpStatusEnum.BAD_REQUEST,
      message: 'Amount value should be greater than zero.',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0063]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0063,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'There is a system error ERVMA0063. Please contact Ticket Xpress operator',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0064]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0064,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'There is a system error ERVMA0064. Please contact Ticket Xpress operator',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0068]: {
    [HttpStatusEnum.BAD_REQUEST]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0068,
      httpStatus: HttpStatusEnum.BAD_REQUEST,
      message: 'FaceValue should be in the range of {FaceValue Range}',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0069]: {
    [HttpStatusEnum.BAD_REQUEST]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0069,
      httpStatus: HttpStatusEnum.BAD_REQUEST,
      message: 'Invalid Face Value.',
      category: EdenRedErrorCategoryEnum.F,
    },
  },
  [EdenRedErrorCodeEnum.ERVMA0070]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERVMA0070,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'The voucher issuance is in process, please use the same X-Correlation-Id to try again.',
      category: EdenRedErrorCategoryEnum.D,
    },
  },
  [EdenRedErrorCodeEnum.ERV9999]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERV9999,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'There is a system error ERV9999. Please contact Ticket Xpress operator',
      category: EdenRedErrorCategoryEnum.B,
    },
  },
  [EdenRedErrorCodeEnum.ERV1009]: {
    [HttpStatusEnum.INTERNAL_SERVER_ERROR]: {
      errorCode: EdenRedErrorCodeEnum.ERV1009,
      httpStatus: HttpStatusEnum.INTERNAL_SERVER_ERROR,
      message: 'There is a system error. Please contact Ticket Xpress operator',
      category: EdenRedErrorCategoryEnum.B,
    },
  },
};

export const MAX_QWIK_CILVER_STATUS_RETRY_COUNT = 3;
export const QWIK_CILVER_STATUS_API_CALL_DELAY = 40000;
export const MAX_HUBBLE_STATUS_RETRY_COUNT = 2;
export const HUBBLE_STATUS_FIRST_POLL_DELAY = 60000;
export const HUBBLE_STATUS_API_CALL_DELAY = 40000;
export const MAX_REWARDS_ASSIGNMENT_RETRY_COUNT = 5;

export const MAX_COINS_SPENT_IN_CURRENT_MONTH = 1000000;
export const MIN_REQUIRED_PREVIOUS_MONTH_COINS = 0;

export const CoBrandCardsBinList: string[] = ['652923', '653097', '653094'];
export const ExclusionCobrandCardsMccList: string[] = ['0000'];

export const ExclusionP2MCardsMccList: string[] = ['0000'];

export const UPI_NOVIO_COIN_P2P_DAY_LIMIT = 100;
export const UPI_NOVIO_COIN_P2M_DAY_LIMIT = 500;
export const CO_BRAND_P2M_NOVIO_COIN_PERCENTAGE = 5;
export const P2M_NOVIO_COIN_PERCENTAGE = 5;
export const P2P_NOVIO_COIN_PERCENTAGE = 5;
