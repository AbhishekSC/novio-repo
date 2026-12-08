import path from 'path';
import { BaseLenderMisProcessType } from './BaseLenderMisProcess';

class LenderMisProcessService {
  private toTitleCase(str: string): string {
    return str
      .toLowerCase()
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join('');
  }

  public async getLenderMisClass(lenderId: string): Promise<InstanceType<BaseLenderMisProcessType>> {
    const classPath = `./Lenders/${this.toTitleCase(lenderId)}Mis`;
    const filePath = path.join(__dirname, classPath);

    try {
      const LenderMisClass = (await import(filePath)).default;
      if (typeof LenderMisClass !== 'function') {
        throw {
          message: 'Internal Server Error. Please contact Tech',
        };
      }
      return new LenderMisClass();
    } catch (error) {
      if (error.code === 'MODULE_NOT_FOUND') {
        throw { message: 'We donot process for this lender yet' };
      }
      throw { message: 'Some error occurred while processing the file' };
    }
  }
}

export default LenderMisProcessService;
