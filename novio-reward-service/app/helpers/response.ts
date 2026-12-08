export interface ApiResponse<T = unknown> {
  code?: string;
  message: string;
  status: number;
  data: T;
  metaData: Record<string, unknown>;
}

type PartialResponse<T> = Partial<ApiResponse<T>>;

export class ResponseBuilder<T = unknown> {
  private readonly response: ApiResponse<T>;

  constructor(initial?: PartialResponse<T>) {
    this.response = {
      message: '',
      status: 200,
      data: undefined as T,
      metaData: {},
      ...initial,
    };
  }

  setMessage(message: string): this {
    this.response.message = message;
    return this;
  }

  setStatus(status: number): this {
    this.response.status = status;
    return this;
  }

  setData(data: T): this {
    this.response.data = data;
    return this;
  }

  setMetaData(metaData: Record<string, unknown>): this {
    this.response.metaData = metaData;
    return this;
  }

  merge(partial: PartialResponse<T>): this {
    Object.assign(this.response, partial);
    return this;
  }

  build(): Readonly<ApiResponse<T>> {
    return Object.freeze({ ...this.response });
  }

  // Static factory shortcuts
  static ok<T>(data: T, message = 'Success'): Readonly<ApiResponse<T>> {
    return new ResponseBuilder<T>({ status: 200, message, data }).build();
  }

  static error(status: number, message: string): Readonly<ApiResponse<never>> {
    return new ResponseBuilder<never>({ status, message }).build();
  }
}
