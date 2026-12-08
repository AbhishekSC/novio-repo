import { Logger } from '@poppinss/cliui/build/src/Logger';
import DeviceSecurityValidationDetail from 'App/Models/DeviceSecurityValidationDetail';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import DocumentService from 'App/Services/DocumentService';
import Utils from 'App/Utils/Utils';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import { CountType } from 'Contracts/types/Core';
import { SecurityCheckParametersType } from 'Contracts/types/DeviceSecurity';
import { DateTime } from 'luxon';

type DeviceSecurityReportRequestType = Partial<{
  startDate: string;
  endDate: string;
  deviceSecurityValidationDetailId: number;
  isLoggingEnabled: boolean;
}>;

export default class DeviceSecurityValidationReport {
  private logger = new Logger();

  public async generateReport({
    startDate,
    endDate,
    deviceSecurityValidationDetailId,
    isLoggingEnabled,
  }: DeviceSecurityReportRequestType): Promise<string> {
    const [{ count: totalCount }] = (await this.getData({
      startDate,
      endDate,
      deviceSecurityValidationDetailId,
      options: { countOnly: true },
    })) as CountType[];

    const fileName = `device_security_report_${DateTime.now().toFormat('yyyy_MM_dd_HH_mm')}.csv`;
    const { readStream, writeStream, dataUpload, uploadPath } = await DocumentService.getReportStreams({ fileName });

    const securityCheckFields: Record<keyof SecurityCheckParametersType, unknown> = {
      isRooted: null,
      isRootCloaking: null,
      installationSource: null,
      applicationIds: null,
      isVirtualDevice: null,
      memoryIntegrityCheckFailed: null,
      runtimeVerificationFailed: null,
      debuggingToolsDetected: null,
      proxyNetworkDetected: null,
      vpnNetworkDetected: null,
      isAppLockEnabled: null,
      isApkLockEnabled: null,
      developerOptionEnabled: null,
      usbDebuggingEnabled: null,
      activeUsbConnection: null,
      wirelessDebuggingEnabled: null,
      senderId: null,
      isSenderIdValid: null,
      runtimeManipulationToolDetected: null,
      keyloggerDetected: null,
      unsecuredWifiDetected: null,
      deviceIntegrityCheckPassed: null,
      isBlockedDevice: null,
    };

    if (totalCount === 0) {
      const row = {
        deviceId: null,
        deviceDetails: null,
        Platform: null,
        isBlocked: null,
        isWarned: null,
        createdDate: null,
        ...securityCheckFields,
        response: null,
        integrityToken: null,
        deviceIntegrityCheckResponse: null,
      };
      DocumentService.initiateCSVTransform(row, readStream, writeStream);
    }

    const batchSize = 1000;
    const totalBatches = Math.ceil(totalCount / batchSize);

    for (let i = 0; i < totalBatches; i++) {
      const offset = i * batchSize;
      const data = (await this.getData({
        startDate,
        endDate,
        deviceSecurityValidationDetailId,
        options: { batchSize, offset },
      })) as DeviceSecurityValidationDetail[];

      for (const [index, row] of data.entries()) {
        const mappedSecurityParams = Object.fromEntries(
          Object.entries(securityCheckFields).map(([field]) => [
            field,
            row?.securityParameters?.[field as keyof SecurityCheckParametersType] === undefined
              ? ''
              : row?.securityParameters?.[field as keyof SecurityCheckParametersType],
          ]),
        );

        const rowData = {
          deviceId: row?.deviceId || '',
          deviceDetails: row?.deviceDetails || '',
          platform: row?.platform || '',
          isBlocked: row?.isBlocked || false,
          isWarned: row?.isWarned || false,
          createdDate: DateTime.fromMillis(row?.createdAt?.valueOf()).toFormat('dd-MM-yyyy HH:mm:ss'),
          ...mappedSecurityParams,
          response: row?.response || '',
          integrityToken: row?.integrityToken,
          deviceIntegrityCheckResponse: row?.deviceIntegrityCheckResponse || '',
        };

        if (index === 0 && i === 0) {
          DocumentService.initiateCSVTransform(rowData, readStream, writeStream);
        }
        readStream.push(rowData);
        if (isLoggingEnabled) {
          this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(i * batchSize + index + 1, totalCount)}`);
        }
      }
    }

    return DocumentService.getCdnLink({ uploadPath, readStream, writeStream, dataUpload });
  }

  public async sendReport({
    startDate,
    endDate,
    deviceSecurityValidationDetailId,
    isLoggingEnabled = true,
  }: DeviceSecurityReportRequestType): Promise<void> {
    const link = await this.generateReport({ startDate, endDate, deviceSecurityValidationDetailId, isLoggingEnabled });
    const emailOptions: EmailQueueOptions = {
      template: EmailTemplateEnum.DEVICE_SECURITY_REPORT,
      email: ['rolvy@credilio.in', 'manoj.chaurasiya@credilio.in', 'mrinal@credilio.in', 'munjal@credilio.in'],
      params: {
        subject: `Device-security-report-${DateTime.now().toFormat('dd-MM-yyyy HH:mm:ss')}`,
        text: 'Device security validation report',
        link,
      },
    };

    await EmailQueue.send(emailOptions);
  }

  private async getData({
    startDate,
    endDate,
    deviceSecurityValidationDetailId,
    options,
  }: Omit<DeviceSecurityReportRequestType, 'isLoggingEnabled'> & {
    options: Partial<{ offset: number; batchSize: number; countOnly?: boolean }>;
  }): Promise<CountType[] | DeviceSecurityValidationDetail[]> {
    const baseQuery = DeviceSecurityValidationDetail.query()
      .if(deviceSecurityValidationDetailId, (ifQuery) => {
        ifQuery.where('id', deviceSecurityValidationDetailId as number);
      })
      .if(startDate && endDate, (ifQuery) => {
        ifQuery.whereBetween('createdAt', [startDate as string, endDate as string]);
      });

    if (options && options.offset !== undefined && options.batchSize && !options.countOnly) {
      baseQuery.offset(options.offset).limit(options.batchSize);
    }

    return options && options.countOnly
      ? baseQuery.pojo<CountType>().count('*')
      : baseQuery
          .pojo<DeviceSecurityValidationDetail>()
          .select(
            `${DeviceSecurityValidationDetail.queryColumn('deviceId')} AS deviceId`,
            `${DeviceSecurityValidationDetail.queryColumn('deviceDetails')} AS deviceDetails`,
            `${DeviceSecurityValidationDetail.queryColumn('platform')} AS platform`,
            `${DeviceSecurityValidationDetail.queryColumn('securityParameters')} AS securityParameters`,
            `${DeviceSecurityValidationDetail.queryColumn('isBlocked')} AS isBlocked`,
            `${DeviceSecurityValidationDetail.queryColumn('isWarned')} AS isWarned`,
            `${DeviceSecurityValidationDetail.queryColumn('response')} AS response`,
            `${DeviceSecurityValidationDetail.queryColumn('integrityToken')} AS integrityToken`,
            `${DeviceSecurityValidationDetail.queryColumn(
              'deviceIntegrityCheckResponse',
            )} AS deviceIntegrityCheckResponse`,
            `${DeviceSecurityValidationDetail.queryColumn('createdAt')} AS createdAt`,
          )
          .orderBy('createdAt', 'desc');
  }
}
