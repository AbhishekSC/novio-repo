const fs = require('fs');

const path = 'app/services/queue_service.ts';
let content = fs.readFileSync(path, 'utf8');

// Add imports
content = content.replace("import UsageSyncBackProducer", "import { PaymentTransactionCacheHandler } from '#kafkaHandler/payment_transaction_cache_handler';\nimport { PaymentCacheConsumer } from '#consumers/payment_cache_consumer';\nimport UsageSyncBackProducer");

// Add consumer definition
content = content.replace("private readonly consumers = new CoreGroupConsumer([", "private readonly paymentCacheConsumer = new PaymentCacheConsumer(new PaymentTransactionCacheHandler());\n\n  private readonly consumers = new CoreGroupConsumer([");

// Update startQueue
content = content.replace("this.consumers.connect()", "this.consumers.connect(), this.paymentCacheConsumer.connect()");

// Update stopQueue
content = content.replace("this.consumers.disconnect()", "this.consumers.disconnect(), this.paymentCacheConsumer.disconnect()");

fs.writeFileSync(path, content);
