import { SnakeCaseNamingStrategy, BaseModel } from '@adonisjs/lucid/orm';

export class SnakeCaseStrategy extends SnakeCaseNamingStrategy {
  public tableName(model: typeof BaseModel): string {
    return 'tbl_' + super.tableName(model);
  }
}

BaseModel.namingStrategy = new SnakeCaseStrategy();
