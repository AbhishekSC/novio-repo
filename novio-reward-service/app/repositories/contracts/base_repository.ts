// eslint-disable-next-line @typescript-eslint/naming-convention
export interface IBaseRepository<M> {
  findById(id: string): Promise<M | null>;
  findOne(values: Partial<Record<string, unknown>>): Promise<M | null>;
  findAll(values?: Partial<Record<string, unknown>>): Promise<M[]>;
  create(data: Partial<Record<string, unknown>>): Promise<M>;
  update(id: string, data: Partial<Record<string, unknown>>): Promise<M | null>;
  delete(id: string): Promise<boolean>;
}
