// Type imports only, so the UI bundle never pulls in background code.
import type { ProxyServiceKey } from '@webext-core/proxy-service';

import type { CaptureService } from '@/features/capture/captureService';

/** The keys of the background services that the UI calls through proxy-service. */
export const CAPTURE_SERVICE: ProxyServiceKey<CaptureService> = 'capture';
