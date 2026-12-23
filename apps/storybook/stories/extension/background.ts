import type { CaptureService } from '@/features/capture/captureService';

let answers: Partial<CaptureService> = {};

/** Sets what the capture service answers, until a story sets it again. A call with no answer fails. */
export function setBackground(service: Partial<CaptureService>): void {
    answers = service;
}

/** Takes the place of proxy-service in Storybook, so the UI calls the answers that the story set. */
export function createProxyService(): object {
    return new Proxy(
        {},
        {
            get: (_target, method) =>
                Reflect.get(answers, method) ??
                (() =>
                    Promise.reject(
                        new Error(
                            `The story sets no answer for ${String(method)}.`
                        )
                    )),
        }
    );
}
