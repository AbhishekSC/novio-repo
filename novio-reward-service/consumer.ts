import 'newrelic';
import 'reflect-metadata';
import { Ignitor, prettyPrintError } from '@adonisjs/core';
import { Settings } from 'luxon';
import pg from 'pg';

pg.types.setTypeParser(20, Number.parseInt);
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

/**
 * Boots the app in 'console' environment — no HTTP server at all, matching
 * novio-upi-service's real consumer process (a clean split from the API
 * server, not a second copy of it also serving HTTP).
 */
const ignitor = new Ignitor(APP_ROOT, { importer: IMPORTER });
const app = ignitor.createApp('console');

app.booting(async () => {
  await import('#start/env');
  await import('#start/vine');
});

app.terminating(async () => {
  const { default: QueueService } = await import('#services/queue_service');
  await QueueService.stopQueue();
});

app.listen('SIGTERM', () => ignitor.terminate());
app.listenIf(app.managedByPm2, 'SIGINT', () => ignitor.terminate());

app
  .init()
  .then(() => app.boot())
  .then(() =>
    app.start(async () => {
      const { default: QueueService } = await import('#services/queue_service');
      await QueueService.startQueue();
    }),
  )
  .catch((error) => {
    process.exitCode = 1;
    prettyPrintError(error);
  });
