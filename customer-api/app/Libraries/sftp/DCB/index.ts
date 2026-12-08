import { BaseSFTP } from '..';
import { FileInfo } from 'ssh2-sftp-client';
import { LenderEnum } from 'Contracts/enums/Lender';
import NotFoundException from 'App/Exceptions/NotFoundException';
import fs from 'fs';
import path from 'path';
import os from 'os';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import SftpLogs from 'App/Models/SftpLogs';
import { FileIngestionErrorTypeEnum } from 'Contracts/enums/FileIngestion';
import Env from '@ioc:Adonis/Core/Env';
import Utils from 'App/Utils/Utils';
import Config from '@ioc:Adonis/Core/Config';
import { SftpOperationEnum, SftpStatusEnum } from '../contract/enums';
import { DownloadOptions, ListFilesOptions, UploadOptions } from '../contract/types';

export type SftpErrorResult = {
  errorType: FileIngestionErrorTypeEnum;
  errorMessage: string;
};

class DcbSftpService extends BaseSFTP {
  constructor() {
    super(Config.get('dcbSftp'), LenderEnum.DCB_NOVIO);
  }

  public get baseRemoteDirectory(): string {
    return Env.get('DCB_SFTP_REMOTE_DIRECTORY');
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

  /**
   * Download a file from remote SFTP server
   */
  public async downloadFile(options: DownloadOptions): Promise<string> {
    const { remoteFilePath, localFilePath } = options;
    const startTime = process.hrtime.bigint();

    const fullRemotePath = this.resolveRemotePath(remoteFilePath);

    // Extract filename from remote path and create temp path
    const fileName = remoteFilePath.split('/').pop() || `download_${Date.now()}`;
    const downloadPath = localFilePath || path.join(os.tmpdir(), fileName);

    try {
      await this.download(fullRemotePath, downloadPath);
      const fileSize = (await fs.promises.stat(downloadPath)).size ?? null;

      await this.createLog({
        operation: SftpOperationEnum.DOWNLOAD_FILE,
        localFilePath: downloadPath,
        remoteFilePath: fullRemotePath,
        status: SftpStatusEnum.SUCCESS,
        fileSize: fileSize || undefined,
        duration: Utils.ms(startTime, process.hrtime.bigint()),
      });

      return downloadPath;
    } catch (error) {
      // Try to clean up temp file if it was created
      try {
        await fs.promises.unlink(downloadPath);
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
      } catch (unlinkError) {
        // Ignore unlink errors - file may not exist
      }

      await this.createLog({
        operation: SftpOperationEnum.DOWNLOAD_FILE,
        localFilePath: downloadPath,
        remoteFilePath: fullRemotePath,
        status: SftpStatusEnum.FAILED,
        errorMessage: error.message,
        duration: Utils.ms(startTime, process.hrtime.bigint()),
      });

      // Throw the original error with more context
      throw new UnProcessableException(`SFTP download failed for ${remoteFilePath}: ${error.message}`);
    }
  }

  public async listFiles(options: ListFilesOptions = {}): Promise<FileInfo[]> {
    const { remotePath = '' } = options;
    const fullRemotePath = this.resolveRemotePath(remotePath);
    const startTime = process.hrtime.bigint();

    try {
      const list = await this.list(fullRemotePath);

      await this.createLog({
        operation: SftpOperationEnum.LIST_FILES,
        remoteFilePath: fullRemotePath,
        status: SftpStatusEnum.SUCCESS,
        duration: Utils.ms(startTime, process.hrtime.bigint()),
        meta: { filesCount: list.length },
      });

      return list as FileInfo[];
    } catch (error) {
      await this.createLog({
        operation: SftpOperationEnum.LIST_FILES,
        remoteFilePath: fullRemotePath,
        status: SftpStatusEnum.FAILED,
        errorMessage: error.message,
        duration: Utils.ms(startTime, process.hrtime.bigint()),
      });

      throw new NotFoundException(`Failed to read remote directory: ${fullRemotePath}`);
    }
  }

  /**
   * Fetch a specific remote file and return its content as a Buffer
   */
  public async fetchRemoteFile(remoteFilePath: string): Promise<Buffer> {
    const fullRemotePath = this.resolveRemotePath(remoteFilePath);
    const startTime = process.hrtime.bigint();

    try {
      const buffer = await this.fetch(fullRemotePath);

      await this.createLog({
        operation: SftpOperationEnum.FETCH_FILE,
        remoteFilePath: fullRemotePath,
        status: SftpStatusEnum.SUCCESS,
        fileSize: buffer.length,
        duration: Utils.ms(startTime, process.hrtime.bigint()),
      });

      return buffer;
    } catch (error) {
      await this.createLog({
        operation: SftpOperationEnum.FETCH_FILE,
        remoteFilePath: fullRemotePath,
        status: SftpStatusEnum.FAILED,
        errorMessage: error.message,
        duration: Utils.ms(startTime, process.hrtime.bigint()),
      });

      throw new NotFoundException(`Remote file not found or inaccessible: ${fullRemotePath}`);
    }
  }

  /**
   * Check if a remote file or directory exists
   */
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

  /**
   * Delete a remote file
   */
  public async deleteFile(remoteFilePath: string): Promise<void> {
    const startTime = process.hrtime.bigint();
    const fullRemotePath = this.resolveRemotePath(remoteFilePath);
    const isExists = await this.fileExists(remoteFilePath);
    if (!isExists) {
      throw new NotFoundException(`Remote file not found: ${remoteFilePath}`);
    }

    try {
      await this.delete(fullRemotePath);

      await this.createLog({
        operation: SftpOperationEnum.DELETE_FILE,
        remoteFilePath: fullRemotePath,
        status: SftpStatusEnum.SUCCESS,
        duration: Utils.ms(startTime, process.hrtime.bigint()),
      });
    } catch (error) {
      await this.createLog({
        operation: SftpOperationEnum.DELETE_FILE,
        remoteFilePath: fullRemotePath,
        status: SftpStatusEnum.FAILED,
        errorMessage: error.message,
        duration: Utils.ms(startTime, process.hrtime.bigint()),
      });

      throw new UnProcessableException(`Failed to delete remote file: ${fullRemotePath}\nerror: [${error.message}]`);
    }
  }

  /**
   * Create a remote directory
   */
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

  /**
   * Categorize SFTP error based on error message for better understanding
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public categorizeSftpError(error: any, filePath?: string): SftpErrorResult {
    const errorMsg = (error.message || String(error)).toLowerCase();

    // Authentication errors
    if (
      errorMsg.includes('authentication') ||
      errorMsg.includes('password') ||
      errorMsg.includes('auth') ||
      errorMsg.includes('permission denied') ||
      errorMsg.includes('access denied') ||
      errorMsg.includes('invalid credentials') ||
      errorMsg.includes('login') ||
      errorMsg.includes('expired')
    ) {
      return {
        errorType: FileIngestionErrorTypeEnum.SFTP_AUTHENTICATION_ERROR,
        errorMessage: 'SFTP authentication failed. Please check if the credentials are correct and not expired.',
      };
    }

    // Connection errors
    if (
      errorMsg.includes('connect') ||
      errorMsg.includes('econnrefused') ||
      errorMsg.includes('etimedout') ||
      errorMsg.includes('timeout') ||
      errorMsg.includes('network') ||
      errorMsg.includes('unreachable') ||
      errorMsg.includes('socket') ||
      errorMsg.includes('enotfound') ||
      errorMsg.includes('getaddrinfo')
    ) {
      return {
        errorType: FileIngestionErrorTypeEnum.SFTP_CONNECTION_ERROR,
        errorMessage: 'Unable to connect to SFTP server. Please verify network connectivity and server availability.',
      };
    }

    // File not found errors
    if (
      errorMsg.includes('no such file') ||
      errorMsg.includes('not found') ||
      errorMsg.includes('does not exist') ||
      errorMsg.includes('enoent')
    ) {
      const fileInfo = filePath ? `: ${filePath}` : '';
      return {
        errorType: FileIngestionErrorTypeEnum.SFTP_FILE_NOT_FOUND,
        errorMessage: `File not found on SFTP server${fileInfo}. Please verify the file has been uploaded.`,
      };
    }

    // Generic SFTP error
    return {
      errorType: FileIngestionErrorTypeEnum.SFTP_ERROR,
      errorMessage: `SFTP operation failed: ${error.message}`,
    };
  }
}

export default new DcbSftpService();
