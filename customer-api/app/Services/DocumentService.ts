import Drive from '@ioc:Adonis/Core/Drive';
import Env from '@ioc:Adonis/Core/Env';
import os from 'os';
import FileType from 'file-type';
import { MultipartFileContract } from '@ioc:Adonis/Core/BodyParser';
import { StorageManager } from '@slynova/flydrive';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import { Transform as json2csvTransform } from 'json2csv';
import stream, { Readable } from 'stream';
import { RequestContract } from '@ioc:Adonis/Core/Request';
import path from 'path';
import { join } from 'path';
import fs from 'fs';
import Document from 'App/Models/Document';
import { FileTypeEnum } from 'Contracts/enums/Core';
import Mobile from 'App/Models/Mobile';
import CustomerRegistration from 'App/Models/CustomerRegistration';
import Admin from 'App/Models/Admin';
import NotFoundException from 'App/Exceptions/NotFoundException';
import { AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';
import S3 from 'aws-sdk/clients/s3';
import { AmazonWebServicesS3Storage } from '@slynova/flydrive-s3';

export type ReportStreamType = {
  uploadPath: string;
  readStream: Readable;
  writeStream: stream.PassThrough;
  dataUpload: Promise<S3.ManagedUpload.SendData>;
};

export interface DocumentData {
  request: RequestContract;
  type: string;
  fileName: string;
  filePath: string;
  fileSize?: string;
  fileExtensions?: string[];
  meta?: Record<string, unknown>;
  doNotDeleteTmpFile?: boolean;
}

export interface DocumentData {
  request: RequestContract;
  user: Mobile | CustomerRegistration | Admin;
  type: string;
  lender?: string;
  fileName: string;
  filePath: string;
  fileSize?: string;
  fileExtensions?: string[];
  meta?: Record<string, unknown>;
  doNotDeleteTmpFile?: boolean;
}

export const FileExtensionTypeMapping: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  pdf: 'application/pdf',
  csv: 'text/csv',
  xml: 'application/xml',
  gif: 'image/gif',
  webp: 'image/webp',
};

export type WriteStreamType = {
  writeStream: stream.PassThrough;
  dataUpload: Promise<S3.ManagedUpload.SendData>;
};

export type DriverType = {
  driver: S3;
  location: string;
  bucket: string;
};

export interface Config {
  default: string;
  disks: {
    local: {
      driver: string;
      config: {
        root: string;
      };
    };
    s3: {
      driver: string;
      config: {
        key: string;
        secret: string;
        bucket: string;
        signatureVersion: string;
        cdnUrl: string;
      };
    };
    s3AdminReport: {
      driver: string;
      config: {
        key: string;
        secret: string;
        bucket: string;
        signatureVersion: string;
        cdnUrl: string;
      };
    };
  };
}

class DocumentService {
  private get adminReportBucket(): string {
    return Env.get('AWS_S3_ADMIN_REPORT_BUCKET');
  }

  private get adminReportCdnUrl(): string {
    return Env.get('ADMIN_REPORT_CDN_URL');
  }

  private get bucket(): string {
    return Env.get('AWS_S3_BUCKET');
  }

  public get cdnUrl(): string {
    return Env.get('CDN_BASE_URL');
  }

  private get config(): Config {
    return {
      default: 's3',
      disks: {
        local: {
          driver: 'local',
          config: {
            root: os.tmpdir(),
          },
        },
        s3: {
          driver: 's3',
          config: {
            key: Env.get('AWS_S3_KEY'),
            secret: Env.get('AWS_S3_SECRET'),
            bucket: this.bucket,
            signatureVersion: 's3v4',
            cdnUrl: this.cdnUrl,
          },
        },
        s3AdminReport: {
          driver: 's3',
          config: {
            key: Env.get('AWS_S3_KEY'),
            secret: Env.get('AWS_S3_SECRET'),
            bucket: this.adminReportBucket,
            signatureVersion: 's3v4',
            cdnUrl: this.adminReportCdnUrl,
          },
        },
      },
    };
  }

  public get storage(): StorageManager {
    const storage = new StorageManager(this.config);
    storage.registerDriver('s3', AmazonWebServicesS3Storage);
    return storage;
  }

  public async getWriteStreamForAdminReport(location: string): Promise<WriteStreamType> {
    const driver = this.storage.disk('s3AdminReport').driver() as S3;
    return this.generateWriteStream({ driver, location, bucket: this.adminReportBucket });
  }

  public async cdnLinkForAdminReport(path: string): Promise<string> {
    if (!path) {
      throw new UnProcessableException('Please provide path.');
    }

    return `${this.adminReportCdnUrl}/${path}`;
  }

  private generateWriteStream(data: DriverType): WriteStreamType {
    const pass = new stream.PassThrough();
    return {
      writeStream: pass,
      dataUpload: data.driver.upload({ Bucket: data.bucket, Key: data.location, Body: pass }).promise(),
    };
  }

  public initiateCSVTransform(
    row: Record<string, unknown>,
    readStream: Readable,
    writeStream: stream.PassThrough,
  ): void {
    const ccJson2csv = new json2csvTransform(
      { fields: Object.keys(row) },
      { objectMode: true, encoding: 'utf8', allowHalfOpen: true },
    );
    readStream.pipe(ccJson2csv).pipe(writeStream);
  }

  public async getCdnLink({ uploadPath, readStream, writeStream, dataUpload }: ReportStreamType): Promise<string> {
    readStream.push(null);
    await dataUpload;
    writeStream.end();
    return this.cdnLinkForAdminReport(uploadPath);
  }

  public async getReportStreams({ fileName }: { fileName: string }): Promise<ReportStreamType> {
    const readStream = new Readable({ objectMode: true });
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    readStream._read = function (): void {};
    const uploadPath = `reports/${fileName}`;
    const { writeStream, dataUpload } = await this.getWriteStreamForAdminReport(uploadPath);
    return { uploadPath, readStream, writeStream, dataUpload };
  }

  public async uploadPdfToS3({
    customerId,
    fileBuffer,
    fileName,
    fileType,
    productType,
    s3Location,
  }: {
    customerId: number;
    fileBuffer: Buffer;
    fileName: string;
    fileType: FileTypeEnum;
    productType: AirpayTransactionProductTypeEnum;
    s3Location?: string;
  }): Promise<Document> {
    const location =
      s3Location ?? (productType === AirpayTransactionProductTypeEnum.VALUE_PACK ? 'value-pack' : 'reward');
    try {
      const filePath = `${fileName}`;
      const localFilePath = join(os.tmpdir(), filePath);
      await fs.promises.writeFile(localFilePath, fileBuffer as Buffer as Uint8Array);
      const stat = await fs.promises.stat(localFilePath);
      const fileSize = stat.size;
      const fileExtension = path.extname(localFilePath);
      const s3Path = `${location}/${fileName}`;
      const mimeType = 'application/pdf';
      const storeInfo = await this.put(s3Path, fileBuffer, mimeType);
      const cdnLink = `${Env.get('CDN_BASE_URL')}/${s3Path}`;
      const fileInfo = {
        originalName: filePath,
        storeName: s3Path.slice(s3Path.lastIndexOf('/') + 1),
        mimeType,
        size: fileSize,
        extname: fileExtension,
      };

      const document = Document.validateCreate({
        type: fileType,
        fileInfo,
        storeInfo,
        uploadedBy: customerId,
        meta: { uploadPath: cdnLink },
      });

      try {
        await fs.promises.unlink(localFilePath);
      } catch (error) {}

      return document;
    } catch (error) {
      console.error('Error uploading PDF to S3:', error);
      throw error;
    }
  }

  public async put(
    location: string,
    content: Buffer | NodeJS.ReadableStream | string,
    ContentType: string,
  ): Promise<S3.ManagedUpload.SendData> {
    const params = { Key: location, Body: content, Bucket: this.bucket, ContentType };
    const driver = this.storage.disk('s3').driver() as S3;
    return driver.upload(params).promise();
  }

  public async getPdfBufferFromS3(s3Path: string): Promise<Buffer> {
    try {
      const driver = Drive.use('s3');
      const data = await driver.get(s3Path);
      if (!data) {
        throw new Error('Failed to retrieve PDF file from S3');
      }
      return data;
    } catch (error) {
      throw new Error('Error getting PDF buffer from S3');
    }
  }

  public async uploadFile(data: DocumentData): Promise<Document> {
    const file = data.request.file('file', {
      size: data.fileSize || '25mb',
      extnames: data.fileExtensions || ['xlsx', 'xls', 'cfb'],
    });

    if (!file) {
      throw new UnProcessableException('Please upload a valid Excel file.');
    }

    if (file.hasErrors) {
      const errorMessages: string[] = [];
      file.errors.forEach((error) => {
        errorMessages.push(error.message);
      });

      throw new UnProcessableException(errorMessages.join(', '));
    }

    if (file?.extname && !['xlsx', 'xls', 'csv'].includes(file.extname)) {
      await this.checkFileType(file);
    }

    // Sets the path and move the file
    const localFilePath = join(os.tmpdir(), `${data.filePath}`);
    await file.move(os.tmpdir(), { name: data.filePath, overwrite: true });
    // Create a readable stream from the local Excel file
    const fileStream = fs.createReadStream(localFilePath);
    const uploadPath = data.filePath.slice(0, data.filePath.lastIndexOf('/'));

    // Uploads the file to Amazon S3 and stores the url
    const s3Path = `${data.filePath}`;
    const mimeType = file.type + '/' + file.subtype;
    const storeInfo = await this.put(s3Path, fileStream, mimeType);
    // Destroy the readable stream and delete the temporary file
    fileStream.destroy();
    if (!data?.doNotDeleteTmpFile) {
      await Drive.use('local').delete(data.filePath);
    }

    // Create a document record with information about the uploaded Excel file
    const fileInfo = {
      originalName: file.clientName,
      storeName: data.filePath,
      mimeType,
      size: file.size,
      extname: file.extname,
    };

    const document = await Document.create({
      type: data.type,
      fileInfo,
      storeInfo,
      uploadedBy: data.user.id,
      meta: { ...data.meta, uploadPath, isMasked: false },
    });

    return document;
  }

  public async download(file: string): Promise<string> {
    // check if file exist in s3 or not
    const exists = await Drive.use('s3').exists(file);

    if (!exists) {
      throw new NotFoundException('File not found.');
    }

    // get the existing file buffer data
    const content = await Drive.use('s3').get(file);

    // store to tmp path same as s3 bucket folder structure
    await Drive.use('local').put(file, content);

    return join(os.tmpdir(), file);
  }

  public async checkFileType(file: MultipartFileContract): Promise<void> {
    const fileType = await FileType.fromFile(file.tmpPath as string);
    if (!fileType || fileType.mime !== FileExtensionTypeMapping[fileType.ext]) {
      throw new UnProcessableException('Please upload proper file.');
    }
  }

  public async uploadReportFile(documentPath: string): Promise<string> {
    const driver = Drive.use('s3-admin-report');
    const uploadPath = `query-reports/${documentPath.split('/').pop()}`;
    const fileStream = fs.createReadStream(documentPath);
    const mimeType = this.getImageMimeType(documentPath);
    await driver.putStream(uploadPath, fileStream, { contentType: mimeType });
    fileStream.destroy();
    return this.cdnLinkForAdminReport(uploadPath);
  }

  /**
   * Upload file from local path to S3 and create document record
   */
  public async uploadFileFromLocalPath(options: {
    localFilePath: string;
    s3Path: string;
    type: string;
    uploadedBy?: number;
    meta?: Record<string, unknown>;
  }): Promise<Document> {
    const { localFilePath, s3Path, type, uploadedBy, meta = {} } = options;

    // Get file stats and info
    const fileStats = await fs.promises.stat(localFilePath);
    const fileName = path.basename(localFilePath);
    const fileExtension = path.extname(localFilePath).replace('.', '');

    // Determine mime type
    const mimeType = FileExtensionTypeMapping[fileExtension] || 'application/octet-stream';

    // Create file stream and upload to S3
    const fileStream = fs.createReadStream(localFilePath);
    try {
      const storeInfo = await this.put(s3Path, fileStream, mimeType);

      // Create file info object
      const fileInfo = {
        originalName: fileName,
        storeName: s3Path,
        mimeType,
        size: fileStats.size,
        extname: fileExtension,
      };

      // Create document record
      const document = await Document.create({
        type,
        fileInfo,
        storeInfo,
        meta: { ...meta, uploadPath: path.dirname(s3Path), isMasked: false },
        ...(uploadedBy && { uploadedBy }),
      });

      return document;
    } finally {
      fileStream.destroy();
    }
  }

  private getImageName(path: string): string {
    return path.includes('/') ? (path.split('/').pop() as string) : path;
  }

  private getImageMimeType(path: string): string {
    const imageName = this.getImageName(path);
    const imageExtension = imageName.split('.').pop() as string;
    return FileExtensionTypeMapping[imageExtension];
  }
}

export default new DocumentService();
