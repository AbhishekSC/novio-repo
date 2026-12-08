import net from 'node:net';
import env from '#start/env';
import { customAlphabet } from 'nanoid';

export default class CommonHelper {
  private static readonly privateSubnetList = new net.BlockList();

  private static readonly RFC1918_SUBNET_10 = [10, 0, 0, 0].join('.');

  private static readonly RFC1918_SUBNET_172 = [172, 16, 0, 0].join('.');

  private static readonly RFC1918_SUBNET_192 = [192, 168, 0, 0].join('.');

  static {
    this.privateSubnetList.addSubnet('127.0.0.0', 8);
    this.privateSubnetList.addSubnet(this.RFC1918_SUBNET_10, 8);
    this.privateSubnetList.addSubnet(this.RFC1918_SUBNET_172, 12);
    this.privateSubnetList.addSubnet(this.RFC1918_SUBNET_192, 16);
  }

  public static readonly stringNanoid = customAlphabet(
    '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
    16,
  );

  public static uniqueString(length = 16): string {
    return CommonHelper.stringNanoid(length);
  }

  public static async delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  public static isProduction(): boolean {
    return env.get('NODE_ENV') === 'production';
  }

  public static isIpV4PrivateAddress(ipAddress: string): boolean {
    return net.isIPv4(ipAddress) && this.privateSubnetList.check(ipAddress);
  }

  public static toSnakeCase<T>(obj: T): T {
    if (Array.isArray(obj)) {
      return obj.map((item) => CommonHelper.toSnakeCase(item)) as T;
    }
    if (obj !== null && typeof obj === 'object') {
      return Object.keys(obj as object).reduce((acc, key) => {
        const snakeKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
        // Only set the snake_case key — don't keep the original camelCase key
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (acc as any)[snakeKey] = CommonHelper.toSnakeCase((obj as any)[key]);
        return acc;
      }, {} as T);
    }

    return obj;
  }
}
