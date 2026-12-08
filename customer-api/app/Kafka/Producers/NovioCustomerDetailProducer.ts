import { KafkaTopic } from 'App/Kafka/contract/enum';
import { BaseKafkaProducer } from '../KafkaProducer';
import Event from '@ioc:Adonis/Core/Event';

export type NovioCustomerDetailPayloadType = Partial<{
  customerId: number;
  mobile: number;
  deviceInfo: {
    platform?: string;
    deviceId?: string;
    token: string;
    appVersion?: string;
    osVersion?: string;
  };
  fullName: string;
  userCategory: string;
  accountStatus: string;
  cardIssuedDate: string;
  cardSummary: Partial<{
    sbmStatus: string;
    sbmCardNumber: string;
    dcbStatus: string;
    dcbCardNumber: string;
    iobStatus: string;
    iobCardNumber: string;
    yesBankStatus: string;
    yesBankCardNumber: string;
    sbm: { cardIssued: boolean; creditCardThreshold?: number; cardClosed?: boolean };
    dcb: { cardIssued: boolean; creditCardThreshold?: number; cardClosed?: boolean; entityId?: string };
    yesBank: { isCardIssued: boolean };
    iob: { isCardIssued: boolean; fdAmount?: number };
    sbmThreshold: number;
    dcbThreshold: number;
    iobFdAmount: number;
  }>;
}> & {
  novioCode: string;
};

class NovioCustomerDetailProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.NOVIO_CUSTOMER_DETAILS];
  }

  public async send(options: NovioCustomerDetailPayloadType): Promise<void> {
    try {
      await this.publish(KafkaTopic.NOVIO_CUSTOMER_DETAILS, options);
    } catch (error) {
      Event.emit('log-object', { error, context: 'kafka', message: 'Error sending to queue' });
    }
  }
}

export default new NovioCustomerDetailProducer();
