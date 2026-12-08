import { Edge } from 'edge.js';
import mjml2html from 'mjml';
import app from '@adonisjs/core/services/app';
import { access, constants } from 'node:fs/promises';
import path from 'node:path';

const VIEWS_ROOT = app.makePath('resources/views');
const COMMON_PATH = 'emails/common';

const edge = Edge.create();
edge.mount(VIEWS_ROOT);

export type RenderedEmail = {
  subject: string;
  html: string;
  text?: string;
};

const templateDir = (name: string): string => path.join('emails', name.toLowerCase().replace(/_/g, '-'));

/**
 * Renders an email template from `resources/views/emails/<kebab-name>/`.
 * `subject.edge` -> plain string; `html.edge` -> Edge then MJML compile;
 * `text.edge` -> optional plain string. Mirrors customer-api `EmailQueue.render()`.
 *
 * Exposed as an object so tests can stub `emailRenderer.render` without a real
 * views directory / MJML compile.
 */
export const emailRenderer = {
  async render(name: string, params: Record<string, unknown>): Promise<RenderedEmail> {
    const dir = templateDir(name);

    const subjectRaw = await edge.render(path.join(dir, 'subject'), {
      ...params,
    });
    const subject = subjectRaw.trim();

    const mjmlSource = await edge.render(path.join(dir, 'html'), {
      ...params,
      commonPath: COMMON_PATH,
    });
    // 'skip' — the ported templates carry MJML nesting warnings that mjml still
    // compiles through; customer-api renders them the same way.
    const { html } = await mjml2html(mjmlSource, { validationLevel: 'skip' });

    const rendered: RenderedEmail = { subject, html };

    try {
      await access(path.join(VIEWS_ROOT, dir, 'text.edge'), constants.R_OK);
      rendered.text = await edge.render(path.join(dir, 'text'), { ...params });
    } catch {
      // no text.edge for this template — leave text undefined
    }

    return rendered;
  },
};
