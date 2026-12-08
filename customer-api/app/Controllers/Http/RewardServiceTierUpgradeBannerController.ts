import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RewardsService from 'App/Services/RewardsService';
import CustomerService from 'App/Services/CustomerService';
import { VoucherPricingTierEnum } from 'App/Services/VoucherPricingService';

// Second incoming call from novio-reward-service -> customer-api, for the
// wallet-details composition migration: RewardsService.getRewardsTierUpgradeBanner()
// reaches into RewardBrandOffersService/NonCardedCustomerCtaService, which
// resolve card-application CTA routing and SIM-binding-gated upgrade offers —
// genuinely novio-api-only business logic, not just data. Rather than port
// that logic into reward-service, reward-service calls this endpoint and
// gets the fully-built banner back as-is, same pattern as the voucher-refund
// and card-tier reverse calls.
export default class RewardServiceTierUpgradeBannerController {
  public async show({ params, request, response }: HttpContextContract): Promise<void> {
    const customerId = Number(params.id);
    const pricingTier = request.qs().pricingTier as VoucherPricingTierEnum;
    const appVersion = request.qs().appVersion as string | undefined;
    const simBindingSignature = request.qs().simBindingSignature as string | undefined;

    const customer = await CustomerService.getCustomer({ customerId });
    await CustomerService.loadCustomerDetails(customer);

    const banner = await RewardsService.getRewardsTierUpgradeBanner(
      pricingTier,
      appVersion,
      customer,
      simBindingSignature,
    );

    response.status(200).send(banner ?? {});
  }

  // Discovery (guest, no customer id) variant — used by
  // getDiscoveryUserWalletDetails's migration. No customer to load, so this
  // just forwards straight to the same banner builder with no customer arg,
  // same as the original discovery-user code path did.
  public async showForDiscovery({ request, response }: HttpContextContract): Promise<void> {
    const pricingTier = request.qs().pricingTier as VoucherPricingTierEnum;
    const appVersion = request.qs().appVersion as string | undefined;

    const banner = await RewardsService.getRewardsTierUpgradeBanner(pricingTier, appVersion);

    response.status(200).send(banner ?? {});
  }
}
