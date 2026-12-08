import 'reflect-metadata';
import sourceMapSupport from 'source-map-support';
import { Ignitor } from '@adonisjs/core/build/standalone';
import { Settings } from 'luxon';
import pg from 'pg';
import path from 'path';

pg.types.setTypeParser(20, parseInt);
Settings.defaultZone = 'Asia/Kolkata';

sourceMapSupport.install({ handleUncaughtExceptions: false });

const kernel = new Ignitor(__dirname).kernel('web');

kernel.boot().then(async () => {
  try {
    const { default: AdminReportDownloadQueue } = await import(
      path.join(kernel.application.appRoot, 'app/Queues/AdminReportDownloadQueue')
    );
    await AdminReportDownloadQueue.connectConsumer();
  } catch (error) {
    process.exit(1);
  }
});
