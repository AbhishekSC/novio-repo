import { test } from '@japa/runner';
import BenefitGroupUserMappingApiService from 'App/Libraries/Thriwe/BenefitGroupUserMapping';
import UserMembershipsApiService from 'App/Libraries/Thriwe/UserMemberships';
import UserRegistrationApiService from 'App/Libraries/Thriwe/UserRegistration';
import ThriweApiService from 'App/Libraries/Thriwe';

let thriweUserId = '';
const benefitGroupId = 'EvLKAGD2t7'; // call get benefit group api -> objectId
const customerId = String(526582828423);

test.group('Thriwe JWT :: ', () => {
  // Write your test here
  test('User Registration :: ', async () => {
    const request = { customerId: customerId }; // get customer_id from db_customer -> tbl_customers -> id

    const registration = new UserRegistrationApiService();
    const response = await registration.call(request);

    thriweUserId = response.response?.user?.userId ?? '';
    console.log({ registration: response.response?.user });
  });

  test('Benefit Group User Mapping :: ', async () => {
    const request = { userId: thriweUserId, benefitGroupId };

    const mapping = new BenefitGroupUserMappingApiService();
    const response = await mapping.call(request);

    console.log({ mapping: response.response?.message });
  });

  test('User Membership :: ', async () => {
    const request = { userId: thriweUserId };

    const membership = new UserMembershipsApiService();
    const response = await membership.call(request);

    console.log({ membership: response.response?.results });
  });

  test('Create JWT :: ', async () => {
    const token = await ThriweApiService.generateJWTToken(customerId, [benefitGroupId]);

    console.log({ url: `${ThriweApiService.dashboardBaseUrl}${token}` });
  });
});
