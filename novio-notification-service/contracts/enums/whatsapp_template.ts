/**
 * Catalogue of WhatsApp (WABA) template names. Each value maps to a row in
 * `tbl_whatsapp_templates`, which holds the provider-approved `templateId`,
 * the Edge body used for the audit log, and an `isActive` kill switch.
 *
 * Mirrors customer-api `contracts/enums/WhatsappTemplateEnum.ts`.
 */
export enum WhatsappTemplateEnum {
  DUMMY = 'DUMMY',
}
