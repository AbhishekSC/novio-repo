import swaggerJsDoc from 'swagger-jsdoc';

class SwaggerService {
  public specs(): object {
    const options = {
      failOnErrors: true,
      definition: {
        openapi: '3.0.0',
        info: {
          title: 'Consumer API Documentation',
          version: '1.0.0',
          description: '',
        },
      },
      apis: ['docs/swagger/**/*.yml'],
    };
    return swaggerJsDoc(options);
  }
}

export default new SwaggerService();
