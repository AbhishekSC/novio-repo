import Env from '@ioc:Adonis/Core/Env';

const kafkaConfig = {
  clientId: Env.get('KAFKA_CLIENT_ID'),
  brokerList: Env.get('KAFKA_BROKER_LIST'),
};

export default kafkaConfig;
