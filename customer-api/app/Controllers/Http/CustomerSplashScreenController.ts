import CustomerSplashScreen from 'App/Models/CustomerSplashScreen';
import CustomerSplashScreenService from 'App/Services/CustomerSplashScreenService';

export default class CustomerSplashScreenController {
  public async getSplashScreen(): Promise<Partial<CustomerSplashScreen | null>> {
    return CustomerSplashScreenService.getSplashScreen();
  }
}
