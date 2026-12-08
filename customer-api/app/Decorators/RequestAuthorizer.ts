import { HttpContext } from '@adonisjs/core/build/standalone';
import { validator } from '@ioc:Adonis/Core/Validator';

// eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/explicit-module-boundary-types
export default function (policy: string, validatorClass?: any) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/explicit-module-boundary-types
  return function (_target: any, _propertyKey: string, descriptor: PropertyDescriptor): any {
    const originalMethod = descriptor.value;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    descriptor.value = async function (...args: any[]): Promise<any> {
      const requestContext = HttpContext.get();

      if (requestContext?.request && validatorClass) {
        await validator.validate(new validatorClass(requestContext.request.all()));
      }

      if (requestContext && requestContext.bouncer && requestContext.auth.user) {
        await requestContext.bouncer.with('AdminPolicy' as never).authorize(policy as never, requestContext);
      }
      return originalMethod.apply(this, args);
    };
  };
}
