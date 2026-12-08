import { SimplePaginator } from '@adonisjs/lucid/build/src/Database/Paginator/SimplePaginator';
import { SimplePaginatorContract } from '@ioc:Adonis/Lucid/Database';
import { CherryPick, LucidModel, LucidRow, ModelObject } from '@ioc:Adonis/Lucid/Orm';
import { Serialized } from 'Contracts/types/Transformer';
import _ from 'lodash';

export default abstract class BaseModelResponseTransformer {
  private static cache = new Map();

  public cacheKey = '';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public abstract cherryPick(): Serialized<any>;

  public handle(data: LucidRow | LucidRow[] | SimplePaginatorContract<LucidRow>): ModelObject | ModelObject[] {
    const cacheKey = this.cacheKey || this.constructor.name;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let cherryPick: Serialized<any>;
    if (!cacheKey || !BaseModelResponseTransformer.cache.has(cacheKey)) {
      cherryPick = this.prepareForSerialize(this.cherryPick());
      if (cacheKey) {
        BaseModelResponseTransformer.cache.set(cacheKey, cherryPick);
      }
    } else {
      cherryPick = BaseModelResponseTransformer.cache.get(cacheKey);
    }

    if (data instanceof SimplePaginator) {
      const rows = data.all().map((row) => this.serializeRow(row, cherryPick));
      return new SimplePaginator(data.total, data.perPage, data.currentPage, ...rows);
    }

    if (Array.isArray(data)) {
      return data.map((row) => this.serializeRow(row, cherryPick));
    }

    return this.serializeRow(data, cherryPick);
  }

  public serialize<R extends LucidRow>(model: R, cherryPick?: Serialized<R>): ModelObject {
    return model.serialize(cherryPick as CherryPick);
  }

  public prepareForSerialize<R extends LucidRow>(cherryPick: Serialized<R>): Serialized<R> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const prepared: any = _.clone(cherryPick);
    Object.keys(prepared).forEach((key) => {
      if (key === 'fields') {
        if (Array.isArray(prepared[key])) {
          prepared[key] = prepared[key].map((val: string) => _.snakeCase(val));
        } else if (typeof cherryPick[key] === 'object') {
          (['pick', 'omit'] as const).forEach((objectKey) => {
            if (prepared[key][objectKey] !== undefined) {
              prepared[key][objectKey] = prepared[key][objectKey]?.map((val: string) => _.snakeCase(val));
            }
          });
        }
      } else if (key === 'relations') {
        Object.keys(prepared[key]).forEach((relationKey) => {
          prepared[key][relationKey] = this.prepareForSerialize(prepared[key][relationKey]);
        });
      }
    });
    return prepared;
  }

  private serializeRow<R extends LucidRow>(model: R, cherryPick: Serialized<R>): ModelObject {
    const serialized = this.serialize(model, cherryPick);
    this.deleteUnusedRelations(serialized, model, cherryPick);
    return serialized;
  }

  private deleteUnusedRelations<R extends LucidRow>(
    serialized: ModelObject,
    model: R,
    cherryPick: Serialized<R>,
  ): void {
    const relationKeys = (model.constructor as LucidModel)?.$relationsDefinitions?.keys() ?? [];
    const cherryPickRelations = cherryPick.relations ? Object.keys(cherryPick.relations) : [];
    for (const relationKey of relationKeys) {
      if (!cherryPickRelations.includes(relationKey)) {
        delete serialized[relationKey];
      } else if (cherryPick.relations) {
        const relation = model[relationKey as keyof typeof model] as LucidRow;
        const relationCherryPick = cherryPick.relations[relationKey as keyof typeof cherryPick.relations];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        this.deleteUnusedRelations(serialized[relationKey], relation, relationCherryPick as Serialized<any>);
      }
    }
  }
}
