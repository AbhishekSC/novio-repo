import { type MixpanelConfig } from '#libraries/mixpanel/contracts/types/index';
import env from '#start/env';

const mixpanelConfig: MixpanelConfig = {
  projectId: env.get('MIXPANEL_PROJECT_ID'),
  username: env.get('MIXPANEL_USERNAME'),
};

export default mixpanelConfig;
