import { DateTime } from 'luxon';
import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import {
  CustomerStatusEnum,
  SecuredCardRolloutMapping,
  SecuredCardRolloutRatioEnum,
  SecuredCardVariationEnum,
  CustomerDetailsCaptureTypeEnum,
  CreditCardJourneyTypeEnum,
  DiscoveryJourneyVariationEnum,
  PanVerificationSourceEnum,
} from 'Contracts/enums/Customer';
import { AdminCustomerListRequestType } from './AdminService';
import {
  OldRegistrationStatusEnum,
  RegistrationStatusEnum,
  TimelineStatusEnum,
} from 'Contracts/enums/CustomerRegistration';
import { SimplePaginatorContract } from '@ioc:Adonis/Lucid/Database';
import Event from '@ioc:Adonis/Core/Event';
import CredilioApiService from 'App/Libraries/CredilioApi';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';
import Utils from 'App/Utils/Utils';
import axios from 'axios';
import PDFDocument from 'pdfkit';
import CustomerTimeline from 'App/Models/CustomerTimeline';
import CounterService from './CounterService';
import Env from '@ioc:Adonis/Core/Env';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import CredilioRequestResponseLog from 'App/Models/CredilioRequestResponseLog';
import { CredilioApiStatusEnum, CredilioStepEnum } from 'App/Libraries/CredilioApi/contracts/enum/core';
import { LenderEnum } from 'Contracts/enums/Lender';

type CustomerListRequestType = AdminCustomerListRequestType & {
  status?: Array<RegistrationStatusEnum | CustomerStatusEnum | OldRegistrationStatusEnum>;
};

export type CardIssuedDetailsType = {
  isCardIssued: boolean;
  lender: LenderEnum | null;
};

const YesBankCoBrandFdAmount = 25000;

export type CustomerListResponseType = {
  customerId: number;
  code: string;
  registrationStartDate: DateTime;
  fullName: string;
  status: CustomerStatusEnum;
  sbmSummaryId: number;
  dcbSummaryId: number;
};

export type InvoiceDetails = {
  orderId?: string;
  contactNumber: number;
  invoiceNo: string;
  date: string;
  quantity: number;
  name?: string;
  id?: string;
  brandPackName?: string;
  voucherName?: string;
  planName?: string;
  rate: number;
  amount: string | number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  grandTotal: string | number;
  sac: number;
};

class CustomerService {
  public async getCustomerByPan(pan: string): Promise<Customer | null> {
    return Customer.query().preload('mobile').where(Customer.columnName('pan'), '=', pan).first();
  }

  public async getCustomerByMobile(mobile: number): Promise<Customer | null> {
    const mobileCustomer = await Mobile.query().where({ mobile }).preload('customer').first();
    if (!mobileCustomer?.customer) {
      return null;
    }
    return mobileCustomer.customer;
  }

  public async getCustomerByCode(customerCode: string): Promise<Customer | null> {
    return Customer.query().preload('mobile').where(Customer.columnName('code'), '=', customerCode).first();
  }

  public async getCustomerCodeById(customerId: number): Promise<string> {
    const customer = await Customer.find(customerId);
    return customer?.code ?? '';
  }

  public async loadCustomerDetails(customer: Customer): Promise<void> {
    await Promise.all([
      customer.load('customerSbmLeadDetails'),
      customer.load('customerDcbLeadDetails'),
      customer.load('customerYesBankLeadDetails'),
      customer.load('customerSbmSummary'),
      customer.load('customerDcbSummary'),
    ]);
  }

  public async eligibleForUpi(customer: Customer): Promise<boolean> {
    return customer.isUpiActive;
  }

  public async getCustomer({
    mobile,
    customer,
    customerId,
  }: {
    mobile?: Mobile;
    customer?: Customer;
    customerId?: number;
  }): Promise<Customer> {
    let customerData: Customer | null = null;

    if (customer) {
      customerData = customer;
    } else if (mobile) {
      await mobile.load('customer');
      customerData = mobile.customer;
    } else if (customerId) {
      customerData = await Customer.find(customerId);
    }

    if (!customerData) {
      throw new UnProcessableException('Customer not found');
    }

    if (customerData.status !== CustomerStatusEnum.APPROVED) {
      throw new UnProcessableException('Customer is not approved');
    }

    await customerData.load('mobile');
    if (!customerData.mobile) {
      throw new UnProcessableException('Customer mobile not found');
    }

    return customerData;
  }

  public async getCustomerProfile(authUser: Mobile): Promise<
    Partial<Omit<Customer, 'mobile'>> & {
      mobile: number;
      memberSince: string;
      showSbmNavigation: boolean;
      showDcbNavigation: boolean;
      sbmCardLastFourDigits?: string;
      dcbCardLastFourDigits?: string;
    }
  > {
    const customer = await this.getCustomer({ mobile: authUser });

    const customerData = customer.toObject();

    let showSbmNavigation = false;
    let sbmCardLastFourDigits;
    let dcbCardLastFourDigits;
    if (customer.showSbm) {
      await customer.load('customerSbmLeadDetails');
      if (customer.customerSbmLeadDetails?.cardIssued) {
        showSbmNavigation = true;
        await customer.load('customerSbmSummary');
        sbmCardLastFourDigits = customer.customerSbmSummary?.cardLastFourDigits ?? '****';
      }
    }
    let showDcbNavigation = false;
    if (customer.showDcb) {
      await customer.load('customerDcbLeadDetails');
      if (customer.customerDcbLeadDetails?.cardIssued) {
        await customer.load('customerDcbSummary');
        showDcbNavigation = true;
        dcbCardLastFourDigits = customer.customerDcbSummary?.cardLastFourDigits ?? '****';
      }
    }

    Event.emit('customer:login_expiry', { mobileId: authUser.id });

    return {
      ...customerData,
      mobile: authUser.mobile,
      memberSince: DateTime.fromISO(String(customer.createdAt)).toFormat('MMM yyyy'),
      showSbmNavigation,
      showDcbNavigation,
      sbmCardLastFourDigits,
      dcbCardLastFourDigits,
    };
  }

  public async customerList(
    payload: CustomerListRequestType,
  ): Promise<SimplePaginatorContract<CustomerListResponseType>> {
    return Customer.query()
      .pojo<CustomerListResponseType>()
      .select(
        Customer.queryColumn('id'),
        Customer.queryColumn('code'),
        Customer.queryColumn('registrationStartDate'),
        Customer.queryColumn('fullName'),
        Customer.queryColumn('status'),
        `${CustomerSbmSummary.queryColumn('id')} as sbmSummaryId`,
        `${CustomerDcbSummary.queryColumn('id')} as dcbSummaryId`,
      )
      .if(payload.status, (ifQuery) => {
        ifQuery.whereIn('status', payload.status as CustomerStatusEnum[]);
      })
      .if(payload.mobile, (ifQuery) => {
        ifQuery.whereHas('mobile', (mobileQuery) => {
          mobileQuery.where('mobile', payload.mobile as number);
        });
      })
      .if(payload.email, (ifQuery) => {
        ifQuery.where('email', payload.email as string);
      })
      .if(payload.customerCode, (ifQuery) => {
        ifQuery.andWhere('code', payload.customerCode as string);
      })
      .if(payload.from && payload.to, (ifQuery) => {
        const fromDate = DateTime.fromFormat(payload.from as string, 'yyyy-MM-dd')
          .startOf('day')
          .toUTC()
          .toSQL() as string;

        const toDate = DateTime.fromFormat(payload.to as string, 'yyyy-MM-dd')
          .endOf('day')
          .toUTC()
          .toSQL() as string;

        ifQuery.andWhereBetween(Customer.queryColumn('createdAt'), [fromDate, toDate]);
      })
      .leftJoin(CustomerSbmSummary.table, CustomerSbmSummary.queryColumn('customerId'), Customer.queryColumn('id'))
      .leftJoin(CustomerDcbSummary.table, CustomerDcbSummary.queryColumn('customerId'), Customer.queryColumn('id'))
      .whereNotIn(Customer.queryColumn('status'), [CustomerStatusEnum.IN_PROGRESS])
      .orderBy(Customer.queryColumn('updatedAt'), 'desc')
      .paginate(payload.page || 1, payload.limit || 20);
  }

  public async generateCredilioToken(customer: Customer): Promise<string | void> {
    try {
      let token;
      if (!customer.credilioCustomerId) {
        const response = await CredilioApiService.createOrUpdateCredilioUser(customer, false);
        if (response.data?.userId) {
          customer.credilioCustomerId = response.data?.userId;
          customer.save();
        }
      }

      if (!token) {
        const response = await CredilioApiService.generateToken(customer.credilioCustomerId, customer.id);
        token = response?.data?.token ?? '';
      }
      return token;
    } catch (error) {
      throw error;
    }
  }

  public async generateInvoice(invoice: InvoiceDetails): Promise<Buffer> {
    const logoUrl = Utils.logoImage;
    const logoBuffer = await this.generateImageBuffer(logoUrl);

    const doc: PDFKit.PDFDocument = new PDFDocument({ margin: 50 });

    const buffers: Buffer[] = [];
    doc.on('data', buffers.push.bind(buffers));
    this.generateHeader(doc, logoBuffer);
    this.generateCustomerInformation(doc, invoice);
    this.generateInvoiceTable(doc, invoice);
    this.generateFooter(doc);

    doc.end();
    await new Promise<void>((resolve, reject) => {
      doc.on('end', resolve);
      doc.on('error', reject);
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return Buffer.concat(buffers as any);
  }

  public async generateHeader(doc: PDFKit.PDFDocument, imageBuffer: Buffer): Promise<void> {
    doc
      .fillColor('#11181C')
      .font('Helvetica-Bold')
      .fontSize(22)
      .text('Invoice', 50, 50)
      .fontSize(10)
      .image(imageBuffer, 450, 45, {
        width: 90,
        height: 30,
      })
      .moveDown();
  }

  public async generateFooter(doc: PDFKit.PDFDocument): Promise<void> {
    doc
      .fillColor('#7E868C')
      .fontSize(12)
      .text('Thank you for doing business with us. Have a good day!', 50, 690, { width: 500 });
    this.generateHorizontalLine(doc, 715);
    doc.fontSize(10).text('This a system generated invoice, no signature required.', 50, 720);
    doc.text('Page 1 0f 1 ', 0, 720, { align: 'right' });
  }

  public async generateCustomerInformation(doc: PDFKit.PDFDocument, invoice: InvoiceDetails): Promise<void> {
    const grandTotalText = String(invoice.grandTotal);
    const textWidth = doc.widthOfString(grandTotalText);
    const baseOffset = 500;
    const adjustment = Math.max(0, 50 - (grandTotalText.length - 2) * 2);
    const grandTotalX = baseOffset - textWidth + adjustment;

    doc
      .fillColor('#7E868C')
      .font('Helvetica')
      .fontSize(10)
      .text(`No:`, 50, 75)
      .text(`Order Id:`, 50, 110)
      .text(`Invoice Date:`, 50, 130)
      .text(`Cust. Name:`, 230, 110)
      .text(`Cust. Id:`, 230, 130)
      .text(`Contact:`, 230, 150)
      .fillColor('#11181C')
      .text(`${invoice.invoiceNo}`, 70, 75)
      .text(`${invoice.orderId}`, 120, 110)
      .text(`${invoice.date}`, 120, 130)
      .text(`${invoice.name}`, 300, 110)
      .text(`${invoice.id}`, 300, 130)
      .text(`${invoice.contactNumber}`, 300, 150)
      .font('Helvetica')
      .text('Invoice Issued By', 50, 180)
      .fillColor('#7E868C')
      .text('Credilio Financial Technologies Pvt Ltd', 50, 195)
      .text(
        'Classic Pentagon, 1001, Western Express Hwy, Parshiwada, Chakala, Andheri East, Parshiwada, Mumbai, Maharashtra 400053',
        50,
        210,
      )
      .text('GSTIN:', 50, 235)
      .text('PAN:', 190, 235)
      .fillColor('#11181C')
      .text(`27AAICC8500C1ZZ`, 88, 235)
      .text(`AAICC8500C`, 218, 235)
      .fillColor('#7E868C')
      .font('Helvetica-Bold')
      .fontSize(14)
      .fillColor('#11181C')
      .text(`Grand Total:`, 370, 330)
      .font('resources/fonts/NotoSans-Bold.ttf')
      .fontSize(13)
      .text('₹', grandTotalX, 326)
      .font('Helvetica-Bold')
      .fontSize(14)
      .text(grandTotalText, 0, 330, { align: 'right' })
      .moveDown();
  }

  public async generateTableRow(
    doc: PDFKit.PDFDocument,
    y: number,
    c1: string,
    c2: string,
    c3: string,
    c4: string,
    c5: string,
  ): Promise<void> {
    doc
      .fontSize(10)
      .text(c1, 50, y)
      .text(c2, 70, y)
      .text(c3, 240, y, { width: 90, align: 'right' })
      .text(c4, 370, y)
      .text(c5, 0, y, { align: 'right' });
  }

  public async generateInvoiceTable(doc: PDFKit.PDFDocument, invoice: InvoiceDetails): Promise<void> {
    const invoiceTableTop = 265;

    doc.font('Helvetica-Bold');
    doc.rect(25, invoiceTableTop - 15, 550, 39).fill('#ECEEEF');
    doc.fillColor('#687076');
    this.generateTableRow(doc, invoiceTableTop, '#', 'Particulars', 'Qty', 'Rate', 'Total');
    doc.font('resources/fonts/NotoSans-Regular.ttf').fillColor('#11181C');

    const position = invoiceTableTop + 30;
    this.generateTableRow(
      doc,
      position,
      '1',
      `${invoice.planName ? invoice.planName : 'Sale of Voucher'}`,
      `${invoice.quantity}`,
      `₹${invoice.rate}`,
      `₹${invoice.amount}`,
    );
    this.generateHorizontalLine(doc, position + 25);
  }

  public async generateHorizontalLine(doc: PDFKit.PDFDocument, y: number): Promise<void> {
    doc.strokeColor('#F1F3F5').lineWidth(1).moveTo(25, y).lineTo(575, y).stroke().moveDown();
  }

  public async generateImageBuffer(imageUrl: string): Promise<Buffer> {
    const response = await axios.get(imageUrl, { responseType: 'arraybuffer' });
    return Buffer.from(response.data, 'base64');
  }

  public async setBureauFetchInitiateDate(customerId: number, bureauFetchInitiatedAt: string): Promise<void> {
    const customer = await Customer.find(customerId);
    if (!customer) {
      return;
    }
    const meta = Object.assign({}, customer.meta, { bureauFetchInitiatedAt });
    await Customer.updateOneBy({ id: customerId }, { meta });
  }

  public async getBureauFetchInitiateDateDiff(customer: Customer): Promise<number | null> {
    if (!customer?.meta?.bureauFetchInitiatedAt) {
      return null;
    }
    const initiatedAt = DateTime.fromISO(customer.meta.bureauFetchInitiatedAt);
    return DateTime.now().diff(initiatedAt, 'seconds').seconds;
  }

  public async doesBureauFetchWaitingPeriodCompleted(customer: Customer): Promise<boolean> {
    const bureauFetchInitiateDateDiff = await this.getBureauFetchInitiateDateDiff(customer);
    if (bureauFetchInitiateDateDiff === null) {
      return false;
    }
    return bureauFetchInitiateDateDiff >= Utils.bureauReportWaitingPeriodInSeconds;
  }

  public async hasCardIssued(customerId: number): Promise<CardIssuedDetailsType> {
    const customer = await Customer.query()
      .where(Customer.columnName('id'), customerId)
      .preload('customerSbmLeadDetails')
      .preload('customerDcbLeadDetails')
      .preload('customerYesBankLeadDetails')
      .preload('customerSbmSummary')
      .preload('customerDcbSummary')
      .first();

    if (!customer) {
      throw new UnProcessableException('Customer not found');
    }

    const iobCustomerDetail = await IobCustomerDetail.findOneBy({ customerId: customer.id });

    const hasSbmCard =
      (customer.customerSbmLeadDetails?.cardIssued && !customer.customerSbmSummary?.cardClosed) ?? false;
    const hasDcbCard =
      (customer.customerDcbLeadDetails?.cardIssued && !customer.customerDcbSummary?.cardClosed) ?? false;
    const hasYesBankCard = customer.customerYesBankLeadDetails?.isCardIssued ?? false;
    const hasIobCard = iobCustomerDetail?.cardIssued ?? false;

    // Priority matches previous getPlans FD logic: YES > SBM > DCB > IOB
    let lender: LenderEnum | null = null;
    if (hasYesBankCard) {
      lender = LenderEnum.YES_NOVIO;
    } else if (hasSbmCard) {
      lender = LenderEnum.SBM;
    } else if (hasDcbCard) {
      lender = LenderEnum.DCB_NOVIO;
    } else if (hasIobCard) {
      lender = LenderEnum.IOB_NOVIO;
    }

    return {
      isCardIssued: hasSbmCard || hasDcbCard || hasYesBankCard || hasIobCard,
      lender,
    };
  }

  public async hasYesBankCardIssued(customerId: number): Promise<boolean> {
    const customer = await Customer.query()
      .where(Customer.columnName('id'), customerId)
      .preload('customerYesBankLeadDetails')
      .first();

    if (!customer) {
      throw new UnProcessableException('Customer not found');
    }

    return customer.customerYesBankLeadDetails?.isCardIssued ?? false;
  }

  public async getCobrandFdAmount(customerId: number, lender?: LenderEnum | null): Promise<number> {
    const customer = await Customer.query()
      .where(Customer.columnName('id'), customerId)
      .preload('customerSbmLeadDetails')
      .preload('customerDcbLeadDetails')
      .preload('customerSbmSummary')
      .preload('customerDcbSummary')
      .first();

    let iobCustomerDetail: IobCustomerDetail | null = null;
    if (customer) {
      iobCustomerDetail = await IobCustomerDetail.findOneBy({ customerId: customer.id });
    }

    const sbmFdAmount = !customer?.customerSbmSummary?.cardClosed
      ? customer?.customerSbmLeadDetails?.creditCardThreshold || 0
      : 0;

    const dcbFdAmount = !customer?.customerDcbSummary?.cardClosed
      ? customer?.customerDcbLeadDetails?.creditCardThreshold || 0
      : 0;

    const iobFdAmount = iobCustomerDetail?.meta?.fdAmount ?? 0;

    if (lender) {
      switch (lender) {
        case LenderEnum.YES_NOVIO:
          return YesBankCoBrandFdAmount;
        case LenderEnum.SBM:
          return sbmFdAmount;
        case LenderEnum.DCB_NOVIO:
          return dcbFdAmount;
        case LenderEnum.IOB_NOVIO:
          return iobFdAmount;
        default:
          return 0;
      }
    }

    return sbmFdAmount > 0 ? sbmFdAmount : dcbFdAmount > 0 ? dcbFdAmount : iobFdAmount;
  }

  public async createCustomerTimeline(value: {
    customerId: number;
    status: TimelineStatusEnum;
    voucherId?: string;
    groupId?: string;
    planType?: string;
  }): Promise<CustomerTimeline> {
    const { customerId, status, voucherId, groupId, planType } = value;
    let metaData = {};
    if (voucherId || groupId || planType) {
      metaData = { meta: { voucherId, groupId, planType } };
    }
    return CustomerTimeline.validateCreate({ customerId, status, ...metaData });
  }

  public async getSecuredCardRedirectionRatio(): Promise<CreditCardJourneyTypeEnum> {
    const sbmCardRedirectionPercent = Number(Env.get('SBM_CARD_REDIRECTION_PERCENT', 1));
    const dcbCardRedirectionPercent = Number(Env.get('DCB_CARD_REDIRECTION_PERCENT', 1));
    const iobCardRedirectionPercent = Number(Env.get('IOB_CARD_REDIRECTION_PERCENT', 1));

    const dcbRedirectionThreshold = sbmCardRedirectionPercent + dcbCardRedirectionPercent;
    const iobRedirectionThreshold = dcbRedirectionThreshold + iobCardRedirectionPercent;

    const randomValue = Math.floor(Math.random() * 100);
    const position = randomValue % 100;

    if (position < sbmCardRedirectionPercent) {
      return CreditCardJourneyTypeEnum.SBM;
    }
    if (position < dcbRedirectionThreshold) {
      return CreditCardJourneyTypeEnum.DCB;
    }
    if (position < iobRedirectionThreshold) {
      return CreditCardJourneyTypeEnum.IOB;
    }
    return CreditCardJourneyTypeEnum.UNIFICATION;
  }

  public async getCustomerDetailsCaptureType(appVersion?: string): Promise<CustomerDetailsCaptureTypeEnum | null> {
    const customerPersonalInfoCapturePercent = Number(Env.get('CUSTOMER_PERSONAL_INFO_CAPTURE_PERCENT', 1));

    if (!Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.PERSONAL_INFO_CAPTURE_ROLLOUT_APP_VERSION)) {
      return null;
    }

    if (
      !customerPersonalInfoCapturePercent ||
      customerPersonalInfoCapturePercent < 0 ||
      customerPersonalInfoCapturePercent > 100
    ) {
      return CustomerDetailsCaptureTypeEnum.NAME;
    }

    const meta = { type: 'CUSTOMER_PERSONAL_INFO_CAPTURE_RATIO' };
    let counter = await CounterService.get(meta);

    const position = counter % 100;

    counter += 1;
    await CounterService.set(meta, counter);

    return position <= customerPersonalInfoCapturePercent
      ? CustomerDetailsCaptureTypeEnum.NAME_PAN_DOB
      : CustomerDetailsCaptureTypeEnum.NAME;
  }

  public async getSecuredCardJourneyVariation(
    securedCardVariation?: SecuredCardVariationEnum,
  ): Promise<SecuredCardVariationEnum> {
    const deeplinkVariationExist =
      securedCardVariation &&
      [SecuredCardVariationEnum.BENEFIT_VARIATION_A, SecuredCardVariationEnum.LISTING_VARIATION_B].includes(
        securedCardVariation,
      );
    if (deeplinkVariationExist) {
      return securedCardVariation;
    }
    const rolloutRatio =
      Env.get('SECURED_CARD_VARIATION_A_REDIRECTION_PERCENT') ?? SecuredCardRolloutRatioEnum.HUNDRED_ZERO;

    const variation = SecuredCardRolloutMapping[rolloutRatio as SecuredCardRolloutRatioEnum];

    const meta = { type: 'SECURED_CARD_VARIATION_COUNTER' };
    let counter = await CounterService.get(meta);

    const totalPercentage = variation.BENEFIT_VARIATION_A + variation.LISTING_VARIATION_B;
    const position = counter % (totalPercentage / 10);
    const threshold = variation.BENEFIT_VARIATION_A / 10;

    counter += 1;
    await CounterService.set(meta, counter);

    if (position === 0 && variation.LISTING_VARIATION_B !== 0) {
      return SecuredCardVariationEnum.LISTING_VARIATION_B;
    }

    return position <= threshold
      ? SecuredCardVariationEnum.BENEFIT_VARIATION_A
      : SecuredCardVariationEnum.LISTING_VARIATION_B;
  }

  public async getDiscoveryJourneyVariation(appVersion?: string): Promise<DiscoveryJourneyVariationEnum> {
    // Check if app version supports discovery journey
    if (!Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.DISCOVERY_JOURNEY_ROLLOUT_APP_VERSION)) {
      return DiscoveryJourneyVariationEnum.REGISTRATION;
    }

    const discoveryJourneyRedirectionPercent = Number(Env.get('DISCOVERY_JOURNEY_REDIRECTION_PERCENT', 0));

    // If percent is 0 or invalid, always show registration
    if (!discoveryJourneyRedirectionPercent || discoveryJourneyRedirectionPercent <= 0) {
      return DiscoveryJourneyVariationEnum.REGISTRATION;
    }

    // If percent is 100, always show discovery
    if (discoveryJourneyRedirectionPercent >= 100) {
      return DiscoveryJourneyVariationEnum.DISCOVERY;
    }

    const meta = { type: 'DISCOVERY_JOURNEY_VARIATION_COUNTER' };
    let counter = await CounterService.get(meta);

    const position = counter % 100;

    counter += 1;
    await CounterService.set(meta, counter);

    return position < discoveryJourneyRedirectionPercent
      ? DiscoveryJourneyVariationEnum.DISCOVERY
      : DiscoveryJourneyVariationEnum.REGISTRATION;
  }

  public async isPanDetailsVerifiedAtOnboarding(customer: Customer): Promise<boolean> {
    const goLiveDate = DateTime.fromISO(Env.get('PAN_ONBOARDING_VERIFICATION_RELEASE_DATE'), {
      zone: 'Asia/Kolkata',
    }).startOf('day');

    if (!goLiveDate.isValid || !customer.createdAt?.isValid) {
      return false;
    }

    if (customer.createdAt >= goLiveDate) {
      return (
        customer.panVerificationSource === PanVerificationSourceEnum.SIGNZY &&
        customer.meta?.customerDetailsCaptureType === CustomerDetailsCaptureTypeEnum.NAME_PAN_DOB
      );
    }

    return this.isCustomerNameVerifiedBySignzy(customer);
  }

  private async isCustomerNameVerifiedBySignzy(customer: Customer): Promise<boolean> {
    const latestSignzyLog = await CredilioRequestResponseLog.query()
      .select(['request', 'response'])
      .where({
        customerId: customer.id,
        step: CredilioStepEnum.CREDILIO_SIGNZY_API,
        status: CredilioApiStatusEnum.SUCCESS,
      })
      .whereNull('errorDetails')
      .orderBy('createdAt', 'desc')
      .first();

    if (!latestSignzyLog || !customer.fullName) {
      return false;
    }

    const requestName = latestSignzyLog.request?.name;
    const responseName = latestSignzyLog.response?.data?.name;

    if (!requestName || !responseName) {
      return false;
    }

    const isNameMatched = requestName.trim().toLowerCase() === customer.fullName.trim().toLowerCase();
    const isNameVerified = responseName.toUpperCase() === 'Y';

    return isNameMatched && isNameVerified;
  }

  public async checkNovioCardSectionEligibility(appVersion?: string): Promise<boolean> {
    if (!Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.NOVIO_CARDS_TAB_ROLLOUT_APP_VERSION)) {
      return false;
    }

    const novioCardsSectionDisplayPercent = Number(Env.get('NOVIO_CARDS_SECTION_DISPLAY_PERCENT', 0));
    const randomValue = Math.floor(Math.random() * 100);
    const position = randomValue % 100;
    return position < novioCardsSectionDisplayPercent;
  }
}

export default new CustomerService();
