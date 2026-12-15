import { createAnalytics } from './analytics.ts';

const analytics = createAnalytics();
analytics.bindPrivacy(document);
analytics.page('/');
