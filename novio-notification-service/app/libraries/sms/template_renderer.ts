import { Edge } from 'edge.js';

const edge = Edge.create();

/**
 * Renders an SMS template's Edge body with the message params. Mirrors
 * customer-api `SmsQueue` which does `View.registerTemplate` + `View.render`
 * on the DB-stored `template.text`.
 */
export const renderSmsTemplate = async (templateText: string, params: Record<string, unknown>): Promise<string> => {
  return edge.renderRaw(templateText, params);
};
