import SftpClient, { ConnectOptions, FileInfo, FileStats } from 'ssh2-sftp-client';
import { LenderEnum } from 'Contracts/enums/Lender';

export abstract class BaseSFTP {
  protected client: SftpClient;

  protected config: ConnectOptions;

  private connected = false;

  protected source?: LenderEnum | 'GOOGLE_ADS';

  constructor(config: ConnectOptions, source?: LenderEnum | 'GOOGLE_ADS') {
    this.source = source;
    this.client = new SftpClient();
    this.config = {
      port: 22,
      timeout: 20000,
      ...config,
    };
  }

  /* ================= CONNECTION ================= */
  public get baseRemoteDirectory(): string {
    return './credilio';
  }

  public resolveRemotePath(remotePath: string): string {
    return `${this.baseRemoteDirectory}/${remotePath}`;
  }

  private static readonly CONNECT_MAX_ATTEMPTS = 3;

  private static readonly CONNECT_RETRY_DELAY_MS = 2000;

  protected async connect(): Promise<void> {
    if (this.connected) {
      return;
    }

    for (let attempt = 1; attempt <= BaseSFTP.CONNECT_MAX_ATTEMPTS; attempt++) {
      try {
        await this.client.connect({
          host: this.config.host,
          port: this.config.port,
          username: this.config.username,
          password: this.config.password,
          privateKey: this.config.privateKey,
          passphrase: this.config.passphrase,
          readyTimeout: this.config.timeout,
          keepaliveInterval: this.config.keepaliveInterval,
          keepaliveCountMax: this.config.keepaliveCountMax,
        });
        this.connected = true;
        return;
      } catch (error) {
        if (attempt === BaseSFTP.CONNECT_MAX_ATTEMPTS) {
          throw error;
        }
        // The bank's SFTP gateway intermittently rejects auth on an otherwise
        // valid connection (likely a flaky/load-balanced node on their end) -
        // a fresh client + short backoff reliably succeeds on retry.
        this.client = new SftpClient();
        await new Promise((resolve) => setTimeout(resolve, BaseSFTP.CONNECT_RETRY_DELAY_MS));
      }
    }
  }

  protected async disconnect(): Promise<void> {
    if (!this.connected) {
      return;
    }

    await this.client.end();
    this.connected = false;
  }

  public isConnected(): boolean {
    return this.connected;
  }

  /* ================= FILE OPS ================= */

  protected async withConnection<T>(fn: () => Promise<T>): Promise<T> {
    await this.connect();
    try {
      return await fn();
    } finally {
      await this.disconnect();
    }
  }

  public async upload(localPath: string, remotePath: string): Promise<string> {
    return this.withConnection(() => this.client.put(localPath, remotePath));
  }

  public async download(remotePath: string, localPath: string): Promise<void> {
    await this.withConnection(() => this.client.get(remotePath, localPath));
  }

  public async list(remotePath: string): Promise<FileInfo[]> {
    return this.withConnection(() => this.client.list(remotePath));
  }

  public async fetch(remotePath: string): Promise<Buffer> {
    const data = await this.withConnection(() => this.client.get(remotePath));
    return data as Buffer;
  }

  public async exists(remotePath: string): Promise<boolean> {
    const exists = await this.withConnection(() => this.client.exists(remotePath));
    return !!exists;
  }

  public async delete(remotePath: string): Promise<void> {
    await this.withConnection(() => this.client.delete(remotePath));
  }

  public async rename(oldPath: string, newPath: string): Promise<void> {
    await this.withConnection(() => this.client.rename(oldPath, newPath));
  }

  public async mkdir(remotePath: string, recursive = true): Promise<string> {
    return this.withConnection(() => this.client.mkdir(remotePath, recursive));
  }

  public async stat(remotePath: string): Promise<FileStats> {
    return this.withConnection(() => this.client.stat(remotePath));
  }
}
