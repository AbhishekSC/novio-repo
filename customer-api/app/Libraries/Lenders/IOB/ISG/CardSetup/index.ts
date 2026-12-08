import Base from '../Base';
import Validator from './Validator';
import { IobTokenStepEnum } from '../../contracts/enum';
import { ISG_TOKEN_SCOPES, ISG_TOKEN_ENDPOINTS } from '../../contracts/constant';

export type CardSetupRequestDataType = {
  residenceState: string;
  residenceCountry: string;
  empId?: string;
  fatherName: string;
  sanctionedLim: string;
  solId: string;
  gender: 'M' | 'F';
  employeeCountery?: string;
  applicationNo: string;
  sourcePF?: string;
  employeeCity?: string;
  custAccountNo: string;
  nameOnCard: string;
  accountNo?: string;
  custId: string;
  amtToPay?: string;
  pan: string;
  email: string;
  residencePincode: string | number;
  nameOfOrg: string;
  employeePincode?: string | number;
  aadhaarNo: string;
  motherMaidenName: string;
  tokenId: string;
  residenceAddressLine2: string;
  cardSubType: string;
  cardType: string;
  custName: string;
  employeeState?: string;
  billingDate: string | number;
  employeeAddressLine1?: string;
  dob: string;
  freeText: string;
  custType: string;
  residenceAddressLine1: string;
  residenceCity: string;
  preApproved?: string;
  employeeAddressLine2?: string;
  billingAddress: 'R' | 'O' | 'C';
  maritalStatus: 'S' | 'M';
  contactNo: string | number;
  journeyFlag: 'B' | 'W';
  source?: string;
};

type CardSetupApiRequestDataType = CardSetupRequestDataType;

export type CardSetupResponseDataType = {
  result: 'S' | 'F';
  accId?: string;
  msg?: Array<{ respCode: string; respDesc: string }>;
  cardNumber?: string;
};

type CardSetupApiResponseDataType = CardSetupResponseDataType;

export default class CardSetupService extends Base<
  CardSetupRequestDataType,
  CardSetupApiRequestDataType,
  CardSetupApiResponseDataType,
  CardSetupResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'getCBSData';
  }

  public get apiRequestName(): string {
    return 'isgCBSService:ReqGetCBSData';
  }

  public get apiResponseName(): string {
    return 'isgCBSService:ResGetCBSData';
  }

  public get tokenScope(): string {
    return ISG_TOKEN_SCOPES.CARD_SETUP;
  }

  public get tokenEndpointPath(): string {
    return ISG_TOKEN_ENDPOINTS.CARD_SETUP;
  }

  public get tokenStepEnum(): IobTokenStepEnum {
    return IobTokenStepEnum.ISG_CARD_SETUP_TOKEN;
  }

  public requestKeyMap(): Record<keyof CardSetupRequestDataType, keyof CardSetupApiRequestDataType> {
    return {
      residenceState: 'residenceState',
      residenceCountry: 'residenceCountry',
      empId: 'empId',
      fatherName: 'fatherName',
      sanctionedLim: 'sanctionedLim',
      solId: 'solId',
      gender: 'gender',
      employeeCountery: 'employeeCountery',
      applicationNo: 'applicationNo',
      sourcePF: 'sourcePF',
      employeeCity: 'employeeCity',
      custAccountNo: 'custAccountNo',
      nameOnCard: 'nameOnCard',
      accountNo: 'accountNo',
      custId: 'custId',
      amtToPay: 'amtToPay',
      pan: 'pan',
      email: 'email',
      residencePincode: 'residencePincode',
      nameOfOrg: 'nameOfOrg',
      employeePincode: 'employeePincode',
      aadhaarNo: 'aadhaarNo',
      motherMaidenName: 'motherMaidenName',
      tokenId: 'tokenId',
      residenceAddressLine2: 'residenceAddressLine2',
      cardSubType: 'cardSubType',
      cardType: 'cardType',
      custName: 'custName',
      employeeState: 'employeeState',
      billingDate: 'billingDate',
      employeeAddressLine1: 'employeeAddressLine1',
      dob: 'dob',
      freeText: 'freeText',
      custType: 'custType',
      residenceAddressLine1: 'residenceAddressLine1',
      residenceCity: 'residenceCity',
      preApproved: 'preApproved',
      employeeAddressLine2: 'employeeAddressLine2',
      billingAddress: 'billingAddress',
      maritalStatus: 'maritalStatus',
      contactNo: 'contactNo',
      journeyFlag: 'journeyFlag',
      source: 'source',
    };
  }

  public responseKeyMap(): Record<keyof CardSetupApiResponseDataType, keyof CardSetupResponseDataType> {
    return {
      result: 'result',
      accId: 'accId',
      msg: 'msg',
      cardNumber: 'cardNumber',
    };
  }
}
