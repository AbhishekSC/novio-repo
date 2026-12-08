import fs, { PathLike, EncodingOption, OpenMode } from 'fs';
import { Abortable } from 'events';

export default class FileCache {
  private static map = new Map();

  public static async read(
    path: PathLike,
    options?:
      | ({
          encoding?: null | undefined;
          flag?: OpenMode | undefined;
        } & Abortable)
      | null,
  ): Promise<Buffer>;
  public static async read(
    path: PathLike,
    options?:
      | ({
          encoding: BufferEncoding;
          flag?: OpenMode | undefined;
        } & Abortable)
      | BufferEncoding,
  ): Promise<string>;
  public static async read(path: PathLike, options?: EncodingOption): Promise<Buffer | string> {
    if (!this.map.has(path)) {
      this.map.set(path, fs.promises.readFile(path, options));
    }
    return this.map.get(path);
  }
}
