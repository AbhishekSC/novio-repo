import 'reflect-metadata';
import { join } from 'path';
import getPort from 'get-port';
import { configure } from 'japa';
import sourceMapSupport from 'source-map-support';

process.env.NODE_ENV = 'test';
process.env.ADONIS_ACE_CWD = join(__dirname);
sourceMapSupport.install({ handleUncaughtExceptions: false });

async function startHttpServer(): Promise<void> {
  const { Ignitor } = await import('@adonisjs/core/build/src/Ignitor');
  process.env.PORT = String(await getPort());
  await new Ignitor(__dirname).httpServer().start();
}

function getTestFiles(): string {
  const userDefined = process.argv.slice(2)[0];
  if (!userDefined) {
    return 'tests/**/*.spec.ts';
  }
  return `${userDefined.replace(/\.ts$|\.js$/, '')}.ts`;
}
configure({
  files: getTestFiles(),
  before: [startHttpServer],
});
