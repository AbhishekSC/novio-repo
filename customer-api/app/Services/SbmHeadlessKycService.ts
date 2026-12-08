import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import {
  SbmHeadlessKycScreenAgentAvailabilityResponseType,
  SbmHeadlessKycScreenDataType,
  SbmHeadlessKycScreenKycExpiryTimeResponseType,
} from 'Contracts/types/SbmHeadless';
import { DateTime } from 'luxon';

type WorkingHour = {
  key: string;
  value: string;
};

type ScheduleSlot = {
  dateTime: string | null;
  epoch: number | null;
  value: string;
};

type SlotDefinition = {
  hour: number;
  value: string;
};

type ScheduleConfig = {
  workingHours: string;
  startHour: number;
  endHour: number;
  slotDefinitions: SlotDefinition[];
};

type Schedule = {
  workingHours: string;
  startHour: number;
  endHour: number;
  slots: ScheduleSlot[];
};

class SbmHeadlessKycService {
  private readonly NATIONAL_HOLIDAYS = new Set(['01-26', '05-01', '08-15', '10-02']);

  private readonly SCHEDULE_CONFIG: {
    weekday: ScheduleConfig;
    weekend: ScheduleConfig;
  } = {
    weekday: {
      workingHours: '8:00 AM - 11:00 PM',
      startHour: 8,
      endHour: 23,
      slotDefinitions: [
        { hour: 8, value: '08:00 AM - 11:00 AM' },
        { hour: 11, value: '11:00 AM - 02:00 PM' },
        { hour: 14, value: '02:00 PM - 05:00 PM' },
        { hour: 17, value: '05:00 PM - 08:00 PM' },
        { hour: 20, value: '08:00 PM - 11:00 PM' },
      ],
    },

    weekend: {
      workingHours: '10:00 AM - 07:00 PM',
      startHour: 10,
      endHour: 19,
      slotDefinitions: [
        { hour: 10, value: '10:00 AM - 01:00 PM' },
        { hour: 13, value: '01:00 PM - 04:00 PM' },
        { hour: 16, value: '04:00 PM - 07:00 PM' },
      ],
    },
  };

  private readonly WORKING_HOURS: WorkingHour[] = [
    {
      key: 'Monday to Friday',
      value: this.SCHEDULE_CONFIG.weekday.workingHours,
    },
    {
      key: 'Weekends & Bank holidays',
      value: this.SCHEDULE_CONFIG.weekend.workingHours,
    },
  ];

  private readonly HOLIDAY_MESSAGE = {
    title: 'Video KYC agents will be available Tomorrow',
    subTitle: 'Today is a holiday, Please try again tomorrow',
  };

  private readonly BEFORE_WORKING_HOURS_MESSAGE = {
    title: 'Video KYC agents will be available in a few hours',
    subTitle: null,
  };

  private readonly AFTER_WORKING_HOURS_MESSAGE = {
    title: 'Video KYC agents will be available tomorrow',
    subTitle: null,
  };

  private readonly AFTER_WORKING_HOURS_HOLIDAY_MESSAGE = {
    title: 'Video KYC agents will be available day after tomorrow',
    subTitle: null,
  };

  public async getKycScreenData(sbmLeadDetails: SbmCustomerDetail): Promise<SbmHeadlessKycScreenDataType> {
    const kycExpiryTime = await this.getKycExpiryTime(sbmLeadDetails);
    const agentAvailability = this.checkAgentAvailability();
    return {
      ...kycExpiryTime,
      ...agentAvailability,
    };
  }

  private async getKycExpiryTime(
    sbmLeadDetails: SbmCustomerDetail,
  ): Promise<SbmHeadlessKycScreenKycExpiryTimeResponseType> {
    const aadharCompletedDate = sbmLeadDetails.meta?.aadharCompletedDate
      ? DateTime.fromISO(sbmLeadDetails.meta?.aadharCompletedDate).isValid
        ? DateTime.fromISO(sbmLeadDetails.meta?.aadharCompletedDate).setZone('Asia/Kolkata')
        : DateTime.fromJSDate(new Date(sbmLeadDetails.meta?.aadharCompletedDate)).setZone('Asia/Kolkata')
      : undefined;
    const currentTime = DateTime.now();
    const kycExpiryDate = aadharCompletedDate?.plus({ days: 3 });
    if (!kycExpiryDate || currentTime > kycExpiryDate) {
      return {
        isKycExpired: true,
      };
    }

    return {
      isKycExpired: false,
      aadharCompletedDate,
      kycExpiryDate,
    };
  }

  private checkAgentAvailability(): SbmHeadlessKycScreenAgentAvailabilityResponseType {
    const now = DateTime.now().setZone('Asia/Kolkata');

    if (this.isNationalHoliday(now)) {
      return this.buildUnavailableResponse(now, this.HOLIDAY_MESSAGE);
    }

    if (this.isBeforeWorkingHours(now)) {
      return this.buildUnavailableResponse(now, this.BEFORE_WORKING_HOURS_MESSAGE, true);
    }

    if (this.isAfterWorkingHours(now)) {
      if (this.isNextDayHoliday(now)) {
        return this.buildUnavailableResponse(now, this.AFTER_WORKING_HOURS_HOLIDAY_MESSAGE);
      }
      return this.buildUnavailableResponse(now, this.AFTER_WORKING_HOURS_MESSAGE);
    }

    return this.buildAvailableResponse();
  }

  private buildAvailableResponse(): SbmHeadlessKycScreenAgentAvailabilityResponseType {
    return {
      isAgentAvailable: true,
      workingHours: this.WORKING_HOURS,
    };
  }

  private buildUnavailableResponse(
    date: DateTime,
    message: {
      title: string;
      subTitle: string | null;
    },
    useTodaySchedule = false,
  ): SbmHeadlessKycScreenAgentAvailabilityResponseType {
    const schedule = this.getNextAvailableSchedule(date, useTodaySchedule);

    return {
      isAgentAvailable: false,
      title: message.title,
      subTitle: message.subTitle,
      workingHours: this.WORKING_HOURS,
      slots: schedule.slots,
    };
  }

  private isNationalHoliday(date: DateTime): boolean {
    return this.NATIONAL_HOLIDAYS.has(date.toFormat('MM-dd'));
  }

  private isBeforeWorkingHours(date: DateTime): boolean {
    const config = [6, 7].includes(date.weekday) ? this.SCHEDULE_CONFIG.weekend : this.SCHEDULE_CONFIG.weekday;

    const startTime = date.startOf('day').set({
      hour: config.startHour,
      minute: 0,
      second: 0,
      millisecond: 0,
    });

    return date < startTime;
  }

  private isAfterWorkingHours(date: DateTime): boolean {
    const schedule = [6, 7].includes(date.weekday) ? this.SCHEDULE_CONFIG.weekend : this.SCHEDULE_CONFIG.weekday;

    const endTime = date.startOf('day').set({
      hour: schedule.endHour,
      minute: 0,
      second: 0,
      millisecond: 0,
    });

    return date > endTime;
  }

  private isNextDayHoliday(date: DateTime): boolean {
    return this.isNationalHoliday(date.plus({ days: 1 }));
  }

  private buildScheduleForDate(targetDate: DateTime, config: ScheduleConfig): Schedule {
    return {
      workingHours: config.workingHours,
      startHour: config.startHour,
      endHour: config.endHour,
      slots: config.slotDefinitions.map((slot) => {
        const slotDateTime = targetDate.set({ hour: slot.hour, minute: 0, second: 0, millisecond: 0 });
        return {
          dateTime: slotDateTime.toISO(),
          epoch: slotDateTime.toSeconds(),
          value: slot.value,
        };
      }),
    };
  }

  private getNextAvailableSchedule(date: DateTime, useTodaySchedule = false): Schedule {
    if (useTodaySchedule) {
      const config = [6, 7].includes(date.weekday) ? this.SCHEDULE_CONFIG.weekend : this.SCHEDULE_CONFIG.weekday;
      return this.buildScheduleForDate(date.startOf('day'), config);
    }

    let nextDay = date.plus({ days: 1 }).startOf('day');

    while (this.isNationalHoliday(nextDay)) {
      nextDay = nextDay.plus({ days: 1 });
    }

    const config = [6, 7].includes(nextDay.weekday) ? this.SCHEDULE_CONFIG.weekend : this.SCHEDULE_CONFIG.weekday;
    return this.buildScheduleForDate(nextDay, config);
  }
}

export default new SbmHeadlessKycService();
