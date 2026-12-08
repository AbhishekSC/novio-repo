import { BaseSFTP } from '..';
import { LenderEnum } from 'Contracts/enums/Lender';
import NotFoundException from 'App/Exceptions/NotFoundException';
import fs from 'fs';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import SftpLogs from 'App/Models/SftpLogs';
import { FileIngestionErrorTypeEnum } from 'Contracts/enums/FileIngestion';
import Env from '@ioc:Adonis/Core/Env';
import Utils from 'App/Utils/Utils';
import Config from '@ioc:Adonis/Core/Config';
import { UploadOptions } from '../contract/types';
import { SftpOperationEnum, SftpStatusEnum } from '../contract/enums';

export type SftpErrorResult = {
  errorType: FileIngestionErrorTypeEnum;
  errorMessage: string;
};

class SbmSftpService extends BaseSFTP {
  constructor() {
    super(Config.get('sbmSftp'), LenderEnum.CREDILIO_GILD);
  }

  public get baseRemoteDirectory(): string {
    return Env.get('SBM_SFTP_REMOTE_DIRECTORY');
  }

  public async uploadFile(options: UploadOptions): Promise<boolean> {
    const { localFilePath, remoteFilePath } = options;
    const startTime = process.hrtime.bigint();
    if (!fs.existsSync(localFilePath)) {
      throw new NotFoundException(`Local file not found: ${localFilePath}`);
    }

    const fullRemotePath = this.resolveRemotePath(remoteFilePath);
    const fileSize = (await fs.promises.stat(localFilePath)).size ?? null;

    try {
      const response = await this.upload(localFilePath, fullRemotePath);
      await this.createLog({
        operation: SftpOperationEnum.UPLOAD_FILE,
        localFilePath,
        remoteFilePath: fullRemotePath,
        status: SftpStatusEnum.SUCCESS,
        fileSize: fileSize || undefined,
        duration: Utils.ms(startTime, process.hrtime.bigint()),
      });
      return !!response;
    } catch (error) {
      await this.createLog({
        operation: SftpOperationEnum.UPLOAD_FILE,
        localFilePath,
        remoteFilePath: fullRemotePath,
        status: SftpStatusEnum.FAILED,
        errorMessage: error.message,
        fileSize: fileSize || undefined,
        duration: Utils.ms(startTime, process.hrtime.bigint()),
      });

      throw error;
    }
  }

  public async fileExists(remoteFilePath: string): Promise<boolean> {
    const fullRemotePath = this.resolveRemotePath(remoteFilePath);
    const startTime = process.hrtime.bigint();

    try {
      const exists = await this.exists(fullRemotePath);

      await this.createLog({
        operation: SftpOperationEnum.EXISTS,
        remoteFilePath: fullRemotePath,
        status: SftpStatusEnum.SUCCESS,
        duration: Utils.ms(startTime, process.hrtime.bigint()),
        meta: { exists: !!exists },
      });

      return !!exists;
    } catch (error) {
      await this.createLog({
        operation: SftpOperationEnum.EXISTS,
        remoteFilePath: fullRemotePath,
        status: SftpStatusEnum.FAILED,
        errorMessage: error.message,
        duration: Utils.ms(startTime, process.hrtime.bigint()),
      });

      return false;
    }
  }

  public async createDirectory(remotePath: string): Promise<string> {
    const fullRemotePath = this.resolveRemotePath(remotePath);
    const startTime = process.hrtime.bigint();

    try {
      const response = await this.mkdir(fullRemotePath, true);

      await this.createLog({
        operation: SftpOperationEnum.CREATE_DIRECTORY,
        remoteFilePath: fullRemotePath,
        status: SftpStatusEnum.SUCCESS,
        duration: Utils.ms(startTime, process.hrtime.bigint()),
      });
      return response;
    } catch (error) {
      await this.createLog({
        operation: SftpOperationEnum.CREATE_DIRECTORY,
        remoteFilePath: fullRemotePath,
        status: SftpStatusEnum.FAILED,
        errorMessage: error.message,
        duration: Utils.ms(startTime, process.hrtime.bigint()),
      });

      throw new UnProcessableException(`Failed to create remote directory: ${fullRemotePath}`);
    }
  }

  public async createLog(data: {
    operation: SftpOperationEnum;
    localFilePath?: string;
    remoteFilePath?: string;
    status: SftpStatusEnum;
    errorMessage?: string;
    fileSize?: number;
    duration?: number;
    meta?: Record<string, unknown>;
  }): Promise<SftpLogs> {
    return SftpLogs.create({
      source: this.source,
      operation: data.operation,
      localFilePath: data.localFilePath || null,
      remoteFilePath: data.remoteFilePath || null,
      status: data.status,
      errorMessage: data.errorMessage || null,
      fileSize: data.fileSize || null,
      duration: data.duration || null,
      meta: data.meta || null,
    });
  }
}

export default new SbmSftpService();
