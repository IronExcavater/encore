import { useQuery } from '@tanstack/react-query';
import { browser } from 'wxt/browser';

const TOGGLE_COMMAND = 'toggle-capture';

/** The keys that start and stop a capture, like `Alt+Shift+R`, `null` when a person set none, or `undefined` until the browser answers. */
export default function useCaptureShortcut(): string | null | undefined {
    const commands = useQuery({
        queryKey: ['commands'],
        queryFn: () => browser.commands.getAll(),
    });
    if (commands.data === undefined) return undefined;
    const command = commands.data.find(({ name }) => name === TOGGLE_COMMAND);
    return command?.shortcut || null;
}
