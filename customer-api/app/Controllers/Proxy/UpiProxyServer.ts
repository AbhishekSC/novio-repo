import axios, { AxiosRequestConfig, Method } from 'axios';
import Env from '@ioc:Adonis/Core/Env';
import { IncomingHttpHeaders } from 'node:http';

type ForwardOptions = {
  method: Method;
  path: string;
  body?: Record<string, unknown>;
  query?: Record<string, unknown>;
  headers?: IncomingHttpHeaders;
};

export default class UpiProxyService {
  public static readonly baseUrl = Env.get('NOVIO_UPI_SERVICE_BASE_URL');

  public static async forward<T>({ method, path, body, query, headers = {} }: ForwardOptions): Promise<T> {
    const config: AxiosRequestConfig = {
      method,
      url: `${this.baseUrl}${path}`,
      data: body,
      params: query,
      headers,
      validateStatus: () => true,
    };

    const upstream = await axios.request(config);
    return upstream.data as T;
  }
}
