import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import { getAbsoluteFSPath } from 'swagger-ui-dist';
import path from 'path';
import fs from 'fs';
import mime from 'mime';
import Route from '@ioc:Adonis/Core/Route';
import SwaggerService from 'App/Services/SwaggerService';

export default class SwaggerController {
  public async ui({ params, response }: HttpContextContract): Promise<void> {
    if (!params.fileName) {
      return response.redirect().toRoute('docs.ui', { fileName: 'index.html' });
    }
    const fileName = params.fileName ? params.fileName : 'index.html';
    const filePath = path.join(getAbsoluteFSPath(), fileName);
    const contentType = mime.getType(filePath);
    let fileContent = await fs.promises.readFile(filePath, 'utf-8');
    if (fileName.includes('initializer')) {
      fileContent = fileContent.replace('https://petstore.swagger.io/v2/swagger.json', Route.makeUrl('docs.specs'));
      fileContent = fileContent.replace('deepLinking: true,\n', 'deepLinking: true,\n\tpersistAuthorization: true,\n');
    }
    response.header('Content-Type', contentType as string).send(fileContent);
  }

  public async specs({ response }: HttpContextContract): Promise<void> {
    response.header('Content-Type', 'application/json').send(SwaggerService.specs());
  }
}
