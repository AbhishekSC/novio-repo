import mail from '@adonisjs/mail/services/main';
import axios from 'axios';
import CommonHelper from '#helpers/common';

/**
 * One attachment on an outbound email. Exactly one of `url` (a fetchable
 * link — e.g. a presigned S3 URL) or `content` (base64) must be set. A local
 * filesystem path is deliberately not supported — the file would live on the
 * producing service's host, not this one.
 */
export type EmailAttachment = {
  filename: string;
  contentType?: string;
  url?: string;
  content?: string;
};

export type EmailSendOptions = {
  to: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  subject: string;
  html: string;
  text?: string;
  attachments?: EmailAttachment[];
};

export type EmailProviderResult = {
  response: unknown;
  responseTime: number;
  isFailed: boolean;
};

/** Max bytes fetched for a single URL attachment. */
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

const toList = (value?: string | string[]): string[] => {
  if (!value) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
};

type ResolvedAttachment = {
  filename: string;
  content: Buffer;
  contentType?: string;
};

const resolveAttachment = async (attachment: EmailAttachment): Promise<ResolvedAttachment> => {
  if (attachment.content && attachment.url) {
    throw new Error(`attachment ${attachment.filename}: set exactly one of "content" or "url"`);
  }
  if (attachment.content) {
    return {
      filename: attachment.filename,
      content: Buffer.from(attachment.content, 'base64'),
      contentType: attachment.contentType,
    };
  }
  if (attachment.url) {
    const { data } = await axios.get<ArrayBuffer>(attachment.url, {
      responseType: 'arraybuffer',
      timeout: 15_000,
      maxContentLength: MAX_ATTACHMENT_BYTES,
    });
    return {
      filename: attachment.filename,
      content: Buffer.from(data),
      contentType: attachment.contentType,
    };
  }
  throw new Error(`attachment ${attachment.filename}: one of "content" or "url" is required`);
};

/**
 * Email provider backed by `@adonisjs/mail` (SMTP mailer, matching
 * customer-api's setup). `send()` returns the same
 * `{ response, responseTime, isFailed }` contract the other channels use.
 */
export class EmailProvider {
  public async send(options: EmailSendOptions): Promise<EmailProviderResult> {
    const attachments = await Promise.all((options.attachments ?? []).map(resolveAttachment));

    const hrStart = process.hrtime.bigint();
    const mailResponse = await mail.send((message) => {
      message.subject(options.subject).html(options.html);
      toList(options.to).forEach((address) => message.to(address));
      toList(options.cc).forEach((address) => message.cc(address));
      toList(options.bcc).forEach((address) => message.bcc(address));
      if (options.text) {
        message.text(options.text);
      }
      for (const attachment of attachments) {
        message.attachData(attachment.content, {
          filename: attachment.filename,
          contentType: attachment.contentType,
        });
      }
    });
    const hrEnd = process.hrtime.bigint();

    const { messageId, original } = mailResponse as unknown as {
      messageId?: string;
      original?: {
        accepted?: unknown[];
        rejected?: unknown[];
        response?: string;
      };
    };
    const accepted = original?.accepted ?? [];
    const rejected = original?.rejected ?? [];

    return {
      response: { messageId, accepted, rejected, response: original?.response },
      responseTime: CommonHelper.ms(hrStart, hrEnd),
      isFailed: rejected.length > 0 || accepted.length === 0,
    };
  }
}
