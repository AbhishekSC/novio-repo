import { UpiNotificationTemplateEnum } from '#contracts/enums/upi';

export const notificationTemplates: {
  name: UpiNotificationTemplateEnum;
  title: string;
  body: string;
  isActive: boolean;
}[] = [
  {
    name: UpiNotificationTemplateEnum.OLIVE_UPI_COLLECT_REQUEST_TEMPLATE,
    title: '{{ recipientDetails }} has requested money from you on your novio app',
    body: 'On approving the request, Rs {{ amount }} will be debited from your account.',
    isActive: true,
  },
  {
    name: UpiNotificationTemplateEnum.OLIVE_UPI_RECURRING_AUTOPAY_REQUEST_TEMPLATE,
    title: 'Recurring autopay request sent by {{ recipientDetails }}',
    body: 'on your novio app has been successfully debited. Tap to check details.',
    isActive: true,
  },
  {
    name: UpiNotificationTemplateEnum.OLIVE_UPI_ONETIME_AUTOPAY_REQUEST_TEMPLATE,
    title: 'One-Time autopay request sent by {{ recipientDetails }}',
    body: 'on your novio app has been successfully debited. Tap to check details.',
    isActive: true,
  },
  {
    name: UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_REQUEST_TEMPLATE,
    title: '{{ recipientDetails }} has sent you an Autopay request on your novio app',
    body: 'Tap to review and approve or decline the request.',
    isActive: true,
  },
  {
    name: UpiNotificationTemplateEnum.OLIVE_UPI_COMPLAINT_RESOLVED_TEMPLATE,
    title: 'Your UDIR complaint has been resolved.',
    body: 'Resolution Remarks: {{ resolution }}.Click here to view more details.',
    isActive: true,
  },
  {
    name: UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_UPDATE_REQUEST_TEMPLATE,
    title: 'Autopay request sent by {{ recipientDetails }}',
    body: 'on your novio app has been updated. Tap to review and approve or decline the request.',
    isActive: true,
  },
  {
    name: UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_REVOKE_REQUEST_TEMPLATE,
    title: 'Autopay request sent by {{ recipientDetails }}',
    body: ' on your novio app has been {{ status }}D. Tap to check details.',
    isActive: true,
  },
  {
    name: UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_EXECUTED_SUCCESS_TEMPLATE,
    title: 'Recurring autopay request sent by {{ recipientDetails }} ',
    body: 'on your novio app has been successfully debited. Tap to check details.',
    isActive: true,
  },
  {
    name: UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_EXECUTED_FAILURE_TEMPLATE,
    title: 'Status of your mandate by {{ recipientDetails }} has changed to {{result}}.',
    body: 'Tap to check details.',
    isActive: true,
  },
  {
    name: UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_EXECUTED_ONE_TIME_TEMPLATE,
    title: 'One-Time autopay request sent by {{ recipientDetails }}',
    body: 'on your novio app has been successfully debited. Tap to check details.',
    isActive: true,
  },
  {
    name: UpiNotificationTemplateEnum.OLIVE_UPI_AUTOPAY_PRE_DEBIT_MANDATE_REMINDER,
    title: 'AutoPay Reminder',
    body: '₹{{ amount }} will be debited to {{ mandateName }} tomorrow.',
    isActive: true,
  },
  {
    name: UpiNotificationTemplateEnum.OLIVE_UPI_LITE_PAYMENT_CONFIRMATION_TEMPLETE,
    title: '₹{{ amount }} is now added to your UPI Lite account.',
    body: 'You can now make faster small-value payments',
    isActive: true,
  },
];
