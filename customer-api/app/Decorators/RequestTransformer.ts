import BaseModelResponseTransformer from 'App/Transformers/BaseModelResponseTransformer';

export default function (transformerClass: new () => BaseModelResponseTransformer) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/explicit-module-boundary-types
  return function (_target: any, _propertyKey: string, descriptor: PropertyDescriptor): any {
    const originalMethod = descriptor.value;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    descriptor.value = async function (...args: any[]): Promise<any> {
      const result = await originalMethod.apply(this, args);
      return new transformerClass().handle(result);
    };
  };
}
