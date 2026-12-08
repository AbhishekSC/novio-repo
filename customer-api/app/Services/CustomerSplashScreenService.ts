import CustomerSplashScreen from 'App/Models/CustomerSplashScreen';
import { CustomerSplashScreenTypeEnum } from 'Contracts/enums/CustomerSplashScreenTypeEnum';
import { DateTime } from 'luxon';

class CustomerSplashScreenService {
  public async getSplashScreen(): Promise<Partial<CustomerSplashScreen | null>> {
    const currentDate = DateTime.now().toFormat('yyyy-MM-dd HH:mm:ss');

    const splashScreens = await CustomerSplashScreen.query()
      .where('type', CustomerSplashScreenTypeEnum.DEFAULT)
      .orWhere((orQuery) => {
        orQuery
          .where('type', CustomerSplashScreenTypeEnum.CUSTOM)
          .andWhere('startDate', '<', currentDate)
          .andWhere('endDate', '>', currentDate)
          .where('isActive', true);
      })
      .orderBy('createdAt', 'desc')
      .limit(2);

    let splashScreen: CustomerSplashScreen | undefined;
    splashScreen = splashScreens.find((screen) => screen.type === CustomerSplashScreenTypeEnum.CUSTOM);
    if (!splashScreen) {
      splashScreen = splashScreens.find((screen) => screen.type === CustomerSplashScreenTypeEnum.DEFAULT);
    }

    return { id: splashScreen?.id, url: splashScreen?.url, duration: splashScreen?.duration };
  }
}

export default new CustomerSplashScreenService();
