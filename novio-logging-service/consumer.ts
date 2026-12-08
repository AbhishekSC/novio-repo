import 'newrelic';
import 'reflect-metadata';
import { Ignitor, prettyPrintError } from '@adonisjs/core';
import { Settings } from 'luxon';

Settings.defaultZone = 'Asia/Kolkata';

/**
 * URL to the application root
 */
const APP_ROOT = new URL('./', import.meta.url);

/**
 * The importer is used to import files in context of the application
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const IMPORTER = (filePath: string): Promise<any> => {
  if (filePath.startsWith('./') || filePath.startsWith('../')) {
    return import(new URL(filePath, APP_ROOT).href);
  }
  return import(filePath);
};

async function startConsumer(): Promise<void> {

  const ignitor = new Ignitor(APP_ROOT, { importer: IMPORTER });
  const app = ignitor.createApp('console');

  app.booting(async () => {
    await import('#start/env');
  });

  app.terminating(async () => {
    const { default: QueueService } = await import('#services/queue_service');
    await QueueService.stopQueue();
  });

  app.listen('SIGTERM', () => ignitor.terminate());
  app.listenIf(app.managedByPm2, 'SIGINT', () => ignitor.terminate());

  await app.init();
  await app.boot();
  await app.start(async () => {
    const { default: QueueService } = await import('#services/queue_service');
    await QueueService.startQueue();
  });
}

startConsumer().catch((error) => {
  process.exitCode = 1;
  prettyPrintError(error);
});
