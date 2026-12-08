import NovioCustomerDetailProducer, {
  NovioCustomerDetailPayloadType,
} from 'App/Kafka/Producers/NovioCustomerDetailProducer';

class NovioUpiService {
  public async sendUpiCustomerDetailsToKafka(payload: NovioCustomerDetailPayloadType): Promise<void> {
    await NovioCustomerDetailProducer.send(payload);
  }
}

export default new NovioUpiService();
