import 'reflect-metadata';
import sourceMapSupport from 'source-map-support';
import { Ignitor } from '@adonisjs/core/build/standalone';
import { Settings } from 'luxon';
import pg from 'pg';

pg.types.setTypeParser(20, parseInt);
Settings.defaultZone = 'Asia/Kolkata';

sourceMapSupport.install({ handleUncaughtExceptions: false });

const kernel = new Ignitor(__dirname).kernel('web');

kernel.boot().then(async () => {
  try {
    await import('./start/initiate-queue');
    const { default: QueueService } = await import('App/Services/QueueService');
    await QueueService.startQueue();
  } catch (error) {
    process.exit(1);
  }
});
