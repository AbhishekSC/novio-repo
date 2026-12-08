import EmailLog, { EmailLogParams } from 'App/Models/EmailLog';
import { DateTime } from 'luxon';
import View from '@ioc:Adonis/Core/View';
import fs from 'fs';
import path from 'path';
import Mail from '@ioc:Adonis/Addons/Mail';
import Application from '@ioc:Adonis/Core/Application';
import mjml from 'mjml';
import Utils from 'App/Utils/Utils';
import Env from '@ioc:Adonis/Core/Env';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import EmailTemplate from 'App/Models/EmailTemplate';

export type EmailQueueOptions = {
  template: EmailTemplateEnum;
  email: string | string[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  params?: EmailLogParams;
};

type RenderedTemplate = {
  subject: string;
  html: string;
  text?: string;
};

type PayloadType = { emailLogId: number };

class EmailQueue extends BaseKafkaQueue<PayloadType> {
  private emailAllowList: string[];

  public get checkEmailAllowList(): boolean {
    return Utils.toBoolean(Env.get('CHECK_EMAIL_ALLOW_LIST'));
  }

  public async send(options: EmailQueueOptions): Promise<void> {
    const emailLog = await this.createLog(options);
    try {
      await this.add({ emailLogId: emailLog.id });
    } catch (error) {
      Object.assign(emailLog, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      });
      await emailLog.save();
    }
  }

  public async sendInstant(options: EmailQueueOptions): Promise<{ log: EmailLog; status: boolean }> {
    const log = await this.createLog(options);
    const status = await this.processInternal(log.id);

    return {
      log,
      status,
    };
  }

  private async createLog(options: EmailQueueOptions): Promise<EmailLog> {
    const email = Array.isArray(options.email) ? options.email.join(',') : options.email;
    return EmailLog.validateCreate({
      template: options.template,
      email,
      params: options.params,
    });
  }

  public async process({ emailLogId }: PayloadType): Promise<boolean> {
    return this.processInternal(emailLogId);
  }

  private async processInternal(emailLogId: number): Promise<boolean> {
    const emailLog = await EmailLog.find(emailLogId);

    if (!emailLog) {
      return false;
    }

    const template = await EmailTemplate.findBy('name', emailLog.template);

    if (!template?.isActive) {
      emailLog.error = true;
      emailLog.errorAt = DateTime.local();
      emailLog.errorDetails = 'Invalid Template';
      await emailLog.save();
      return false;
    }

    const renderedTemplate = await this.render(template.name, emailLog.params);

    try {
      const { allowedEmails, notAllowedEmails } = await this.getAllowedAndNotAllowedEmails(emailLog.email);
      if (!allowedEmails.length) {
        throw new Error('Email is not in the allow list.');
      }

      const response = await Mail.send((message) => {
        message.from('noreply@novio.in', 'novio').subject(renderedTemplate.subject).html(renderedTemplate.html);

        for (const email of allowedEmails) {
          message.to(email);
        }

        if (renderedTemplate.text) {
          message.textView(renderedTemplate.text);
        }

        if (emailLog?.params?.attachments) {
          const attachments = Array.isArray(emailLog.params.attachments)
            ? emailLog.params.attachments
            : [emailLog.params.attachments];
          attachments.forEach((attachment) => {
            message.attach(attachment, {});
          });
        }
      });

      let errorDetails = {};
      if (notAllowedEmails.length) {
        errorDetails = {
          error: true,
          errorAt: DateTime.local(),
          errorDetails: `${notAllowedEmails.join(',')} ${
            notAllowedEmails.length === 1 ? 'is' : 'are'
          } not in email allow list`,
        };
      }

      Object.assign(emailLog, {
        subject: renderedTemplate.subject,
        html: renderedTemplate.html,
        text: renderedTemplate.text,
        sent: true,
        sentAt: DateTime.local(),
        responseRaw: response,
        ...errorDetails,
      });
      await emailLog.save();
    } catch (error) {
      Object.assign(emailLog, {
        subject: renderedTemplate.subject,
        html: renderedTemplate.html,
        text: renderedTemplate.text,
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      });
      await emailLog.save();
      return false;
    }

    return true;
  }

  public async render(template: string, params: EmailLogParams): Promise<RenderedTemplate> {
    const viewPath = path.join('emails', template.toLowerCase().replace(/_/g, '-'));
    const commonPath = path.join('emails', 'common');

    const rendered: RenderedTemplate = {
      subject: await View.render(path.join(viewPath, 'subject'), {
        ...params,
      }),
      html: mjml(
        await View.render(path.join(viewPath, 'html'), {
          ...params,
          commonPath,
        }),
      ).html,
    };

    try {
      await fs.promises.access(path.join(Application.viewsPath(), viewPath, 'text.edge'), fs.constants.R_OK);
      rendered.text = await View.render(path.join(viewPath, 'text'), {
        ...params,
      });
    } catch (e) {}

    return rendered;
  }

  private async getAllowedAndNotAllowedEmails(
    email: string,
  ): Promise<{ allowedEmails: string[]; notAllowedEmails: string[] }> {
    const emails = email.split(',');
    if (Utils.isProduction() || !this.checkEmailAllowList) {
      return { allowedEmails: emails, notAllowedEmails: [] };
    }
    try {
      if (this.emailAllowList === undefined) {
        const filePath = path.join(Application.appRoot, '/.data/email-allowlist.json');
        this.emailAllowList = (await import(filePath)).default;
      }
      const allowedEmails: string[] = [];
      const notAllowedEmails: string[] = [];
      emails.forEach((email) => {
        if (this.emailAllowList.includes(email)) {
          allowedEmails.push(email);
        } else {
          notAllowedEmails.push(email);
        }
      });

      return { allowedEmails, notAllowedEmails };
    } catch (error) {
      throw new Error('Unable to read email allowlist.');
    }
  }
}

export default new EmailQueue();
