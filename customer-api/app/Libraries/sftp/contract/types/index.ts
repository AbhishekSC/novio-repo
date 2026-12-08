export interface UploadOptions {
  localFilePath: string;
  remoteFilePath: string;
}

export interface DownloadOptions {
  remoteFilePath: string;
  localFilePath?: string;
}

export interface ListFilesOptions {
  remotePath?: string;
}
