// Type imports only, so the UI bundle never pulls in background code.
import type { ProxyServiceKey } from '@webext-core/proxy-service';

import type { CaptureService } from '@/features/capture/captureService';

/** The keys of the background services that the UI calls through proxy-service. */
export const CAPTURE_SERVICE: ProxyServiceKey<CaptureService> = 'capture';

/** The name of the port that a page with outlines opens, and that the inspector holds while it shows them. */
export const OUTLINES_PORT = 'outlines';
