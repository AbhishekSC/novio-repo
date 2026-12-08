import fs from 'fs';
import archiver, { ArchiverOptions, Format } from 'archiver';
import path from 'path';
import axios from 'axios';
import os from 'os';

// eslint-disable-next-line @typescript-eslint/no-var-requires
archiver.registerFormat('zip-encrypted', require('archiver-zip-encrypted'));

type ZipItOptions = {
  inFile: string;
  buffer?: Buffer;
  outFile?: string;
  password?: string;
};

export default class Zip {
  public static async file(options: ZipItOptions): Promise<string> {
    options.buffer = options.buffer || (await this.getBuffer(options.inFile));
    options.outFile = this.getOutFile(options.inFile, options.outFile);
    await this.buffer(options);
    return options.outFile;
  }

  private static async getBuffer(file: string): Promise<Buffer> {
    if (file.startsWith('http')) {
      const response = await axios.get(file, { responseType: 'arraybuffer' });
      return Buffer.from(response.data, 'utf-8');
    }
    return fs.promises.readFile(file);
  }

  private static getOutFile(inFile: string, outFile?: string): string {
    outFile = outFile || inFile;
    if (outFile.startsWith('http')) {
      outFile = path.join(os.tmpdir(), path.basename(outFile));
    }
    if (!outFile.endsWith('.zip')) {
      outFile += '.zip';
    }
    return outFile;
  }

  private static async buffer(options: ZipItOptions): Promise<void> {
    return new Promise((resolve) => {
      if (!options.outFile) {
        throw new Error('outFile is required.');
      }
      if (!options.buffer) {
        throw new Error('buffer is required.');
      }

      const format = options.password ? 'zip-encrypted' : 'zip';
      const archiverOptions: ArchiverOptions = { zlib: { level: 9 } };
      if (options.password) {
        archiverOptions.encryptionMethod = 'aes256';
        archiverOptions.password = options.password;
      }
      const archive = archiver(format as Format, archiverOptions);

      const output = fs.createWriteStream(options.outFile);
      output.on('close', () => {
        resolve();
      });

      archive.on('warning', (error) => {
        throw error;
      });

      archive.on('error', (error) => {
        throw error;
      });

      archive.pipe(output);

      archive.append(options.buffer, { name: path.basename(options.inFile) });

      archive.finalize();
    });
  }

  public static async multipleFiles(inFiles: string[], outFile: string, fileNames: string[]): Promise<string> {
    const buffers: Buffer[] = [];
    for (const inFile of inFiles) {
      const buffer = await this.getBuffer(inFile);
      buffers.push(buffer);
    }
    const fileName = this.getOutFile(outFile);
    await this.multipleBuffer(buffers, fileName, fileNames);
    return fileName;
  }

  private static async multipleBuffer(buffers: Buffer[], outFile: string, fileNames: string[]): Promise<void> {
    return new Promise((resolve) => {
      const output = fs.createWriteStream(outFile);
      const archive = archiver('zip', { zlib: { level: 9 } });

      output.on('close', () => {
        resolve();
      });

      archive.on('warning', (error) => {
        throw error;
      });

      archive.on('error', (error) => {
        throw error;
      });

      archive.pipe(output);

      for (let i = 0; i < buffers.length; i++) {
        archive.append(buffers[i], { name: path.basename(fileNames[i]) });
      }

      archive.finalize();
    });
  }

  public static async multipleFilesInOneZipUsingStreams(outputFile: string, ...inputFiles: string[]): Promise<string> {
    const attachments = inputFiles.map((file) => fs.createReadStream(file));
    const output = fs.createWriteStream(outputFile.endsWith('.zip') ? outputFile : `${outputFile}.zip`);

    const archive = archiver('zip', { zlib: { level: 9 } });
    archive.on('warning', (error) => {
      throw error;
    });

    archive.on('error', (error) => {
      throw error;
    });

    archive.pipe(output);

    for (const attachment of attachments) {
      archive.append(attachment, { name: path.basename(attachment.path as string) });
    }
    await archive.finalize();

    for (const attachment of attachments) {
      attachment.close();
    }

    return output.path as string;
  }
}
