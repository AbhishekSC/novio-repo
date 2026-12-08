import { CustomerRegistrationScreenEnum } from 'Contracts/enums/Customer';
import { GenderEnum } from 'Contracts/enums/GenderEnum';
import { AttributionSourceEnum } from 'Contracts/enums/AppsFlyer';

export type CustomerProfileCheck = {
  screen: CustomerRegistrationScreenEnum;
  fullName?: string;
  dateOfBirth?: string;
  gender?: GenderEnum;
  pan?: string;
};

export type UtmType = {
  trackerName: string;
  campaignName: string;
  subCampaignId: string;
  subCampaignName: string;
  publisherId: string;
  subPulisherId: string;
  eventSource: string;
  partner: string;
  mediaSource: string;
  channel: string;
  campaignId: string;
  campaignType: string;
  siteId: string;
  campaign: string;
  // Additional UTM fields
  utmPartnerName: string;
  utmMedium: string;
  utmAdvisorCode: string;
  utmAgentId: string;
  utmCard: string;
  utmCustomerId: string;
  utmApplyFor: string;
  utmTerm: string;
  gclId: string;
  // AppsFlyer attribution fields (migrated from appsFlyer)
  afAd: string;
  afCId: string;
  afAdId: string;
  afAdset: string;
  afChannel: string;
  afAdsetId: string;
  advertisingId: string;
  isRetargeting: boolean;
  lastUpdatedAt: string;
};

export type LeadAttributionType = {
  utmSource?: string;
  utmCampaign?: string;
  referrer?: string;
  organizationCode?: string;
  attributionSource?: AttributionSourceEnum;
  assignmentDate?: string;
  utm?: Partial<UtmType>;
};
