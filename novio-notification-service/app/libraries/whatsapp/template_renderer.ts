import { Edge } from 'edge.js';

const edge = Edge.create();

/**
 * Renders a WABA template's Edge body with the message params. Mirrors
 * customer-api `WhatsappQueue` which does `View.registerTemplate` + `View.render`
 * on the DB-stored `template.text`. The rendered string is stored on the
 * notification log for audit only — the vendor renders its own approved
 * template from `templateId` + `parameterValues`.
 */
export const renderWhatsappTemplate = async (
  templateText: string,
  params: Record<string, unknown>,
): Promise<string> => {
  return edge.renderRaw(templateText, params);
};
