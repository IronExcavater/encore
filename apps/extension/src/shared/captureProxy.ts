import { createProxyService } from '@webext-core/proxy-service';

import { CAPTURE_SERVICE } from '@/shared/services';

/** The capture service in the background, for the UI to call. */
export const captureProxy = createProxyService(CAPTURE_SERVICE);
