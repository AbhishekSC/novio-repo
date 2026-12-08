import Database from '@ioc:Adonis/Lucid/Database';
import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import { CredilioGildStatusEnum, CredilioGildSubStatusEnum } from 'Contracts/enums/SbmSpense';

export default class AlterSbmCustomerDetailApplicationStatus extends BaseSchema {
  public async up(): Promise<void> {
    await Database.rawQuery(
      `UPDATE ${SbmCustomerDetail.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.PAN_VALIDATION_ERROR_NSDL_SERVICE_UNAVAILABLE_CUSTOMER_TO_RETRY_IN_SOME_TIME,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.NSDL_SERVER_ERROR,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${CustomerSpenseTimeline.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.PAN_VALIDATION_ERROR_NSDL_SERVICE_UNAVAILABLE_CUSTOMER_TO_RETRY_IN_SOME_TIME,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.NSDL_SERVER_ERROR,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${SbmCustomerDetail.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.PAN_VALIDATION_ERROR_CUSTOMER_TO_RETRY_IN_SOME_TIME,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.SERVER_ERROR,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${CustomerSpenseTimeline.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.PAN_VALIDATION_ERROR_CUSTOMER_TO_RETRY_IN_SOME_TIME,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.SERVER_ERROR,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${SbmCustomerDetail.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.NAME_MISMATCH_CAN_NOT_CONTINUE_THE_APPLICATION,
        CredilioGildStatusEnum.APPLICATION_REJECTED,
        CredilioGildSubStatusEnum.NAME_MISMATCH,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${CustomerSpenseTimeline.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.NAME_MISMATCH_CAN_NOT_CONTINUE_THE_APPLICATION,
        CredilioGildStatusEnum.APPLICATION_REJECTED,
        CredilioGildSubStatusEnum.NAME_MISMATCH,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${SbmCustomerDetail.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.REJECTED_PAN_FACE_MISMATCH_CUSTOMER_TO_UPDATE_IMAGE_ON_PAN,
        CredilioGildStatusEnum.KYC_STAGE,
        CredilioGildSubStatusEnum.REJECTED_PAN_FACE_MISMATCH,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${CustomerSpenseTimeline.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.REJECTED_PAN_FACE_MISMATCH_CUSTOMER_TO_UPDATE_IMAGE_ON_PAN,
        CredilioGildStatusEnum.KYC_STAGE,
        CredilioGildSubStatusEnum.REJECTED_PAN_FACE_MISMATCH,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${SbmCustomerDetail.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.REJECTED_FINANCIAL_QUESTION_ANSWERED_INCORRECTLY_CUSTOMER_TO_RE_ATTEMPT,
        CredilioGildStatusEnum.KYC_STAGE,
        CredilioGildSubStatusEnum.REJECTED_FINANCIAL_QUESTION_ANSWERED_INCORRECTLY,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${CustomerSpenseTimeline.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.REJECTED_FINANCIAL_QUESTION_ANSWERED_INCORRECTLY_CUSTOMER_TO_RE_ATTEMPT,
        CredilioGildStatusEnum.KYC_STAGE,
        CredilioGildSubStatusEnum.REJECTED_FINANCIAL_QUESTION_ANSWERED_INCORRECTLY,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${SbmCustomerDetail.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.VKYC_INCOMPLETE_FAILED_REFUND_INITIATED_CUSTOMER_TO_RETRY_PAYMENT,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.REFUND_INITIATED_CUSTOMER_TO_RETRY_FD_PAYMENT,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${CustomerSpenseTimeline.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.VKYC_INCOMPLETE_FAILED_REFUND_INITIATED_CUSTOMER_TO_RETRY_PAYMENT,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.REFUND_INITIATED_CUSTOMER_TO_RETRY_FD_PAYMENT,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${SbmCustomerDetail.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.VKYC_INCOMPLETE_FAILED_REFUND_SUCCESSFUL_CUSTOMER_TO_RETRY_PAYMENT,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.REFUND_SUCCESS_CUSTOMER_TO_RETRY_FD_PAYMENT,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${CustomerSpenseTimeline.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.VKYC_INCOMPLETE_FAILED_REFUND_SUCCESSFUL_CUSTOMER_TO_RETRY_PAYMENT,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.REFUND_SUCCESS_CUSTOMER_TO_RETRY_FD_PAYMENT,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${SbmCustomerDetail.table} SET status = ?, sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildStatusEnum.KYC_STAGE,
        CredilioGildSubStatusEnum.MAXIMUM_KYC_ATTEMPTED_PLEASE_ASK_CUSTOMER_TO_REACH_OUT_TO_SBM_CALL_CENTRE_TO_RE_ATTEMPT_VKYC,
        CredilioGildStatusEnum.APPLICATION_REJECTED,
        CredilioGildSubStatusEnum.MAXIMUM_KYC_ATTEMPTED,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${CustomerSpenseTimeline.table} SET status = ?, sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildStatusEnum.KYC_STAGE,
        CredilioGildSubStatusEnum.MAXIMUM_KYC_ATTEMPTED_PLEASE_ASK_CUSTOMER_TO_REACH_OUT_TO_SBM_CALL_CENTRE_TO_RE_ATTEMPT_VKYC,
        CredilioGildStatusEnum.APPLICATION_REJECTED,
        CredilioGildSubStatusEnum.MAXIMUM_KYC_ATTEMPTED,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${SbmCustomerDetail.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.EXISTING_TO_BANK_CUSTOMER_VKYC_SKIPPED,
        CredilioGildStatusEnum.KYC_STAGE,
        CredilioGildSubStatusEnum.VKYC_SKIPPED,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${CustomerSpenseTimeline.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.EXISTING_TO_BANK_CUSTOMER_VKYC_SKIPPED,
        CredilioGildStatusEnum.KYC_STAGE,
        CredilioGildSubStatusEnum.VKYC_SKIPPED,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${SbmCustomerDetail.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.AADHAR_VERIFIED_CUSTOMER_TO_COMPLETE_APPLICATION_FORM,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.AADHAR_VERIFIED,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${CustomerSpenseTimeline.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.AADHAR_VERIFIED_CUSTOMER_TO_COMPLETE_APPLICATION_FORM,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.AADHAR_VERIFIED,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${SbmCustomerDetail.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.AADHAR_VERIFICATION_FAIL_INCOMPLETE_DETAILS_IN_AADHAR_CUSTOMER_TO_UPDATE_AADHAR,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.AADHAR_VERIFICATION_FAIL,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${CustomerSpenseTimeline.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.AADHAR_VERIFICATION_FAIL_INCOMPLETE_DETAILS_IN_AADHAR_CUSTOMER_TO_UPDATE_AADHAR,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.AADHAR_VERIFICATION_FAIL,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${SbmCustomerDetail.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.AADHAR_EXPIRED_CUSTOMER_TO_REVERFIY_AADHAR,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.AADHAR_EXPIRED,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${CustomerSpenseTimeline.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.AADHAR_EXPIRED_CUSTOMER_TO_REVERFIY_AADHAR,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.AADHAR_EXPIRED,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${SbmCustomerDetail.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.EMAIL_ID_SUBMITTED_FD_SELECTION_PENDING,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.JOURNEY_STARTED_SELECT_FD_AMOUNT,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${CustomerSpenseTimeline.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.EMAIL_ID_SUBMITTED_FD_SELECTION_PENDING,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.JOURNEY_STARTED_SELECT_FD_AMOUNT,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${SbmCustomerDetail.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.FD_PAYMENT_INITIATED_CUSTOMER_TO_COMPLETE_PAYMENT,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.PAYMENT_REQUEST,
      ],
    );

    await Database.rawQuery(
      `UPDATE ${CustomerSpenseTimeline.table} SET sub_status = ? WHERE status = ? AND sub_status = ?`,
      [
        CredilioGildSubStatusEnum.FD_PAYMENT_INITIATED_CUSTOMER_TO_COMPLETE_PAYMENT,
        CredilioGildStatusEnum.APPLICATION_INCOMPLETE,
        CredilioGildSubStatusEnum.PAYMENT_REQUEST,
      ],
    );
  }
}
