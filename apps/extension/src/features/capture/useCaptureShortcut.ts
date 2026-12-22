import { useQuery } from '@tanstack/react-query';
import { browser } from 'wxt/browser';

const TOGGLE_COMMAND = 'toggle-capture';

/** The keys that start and stop a capture, like `Alt+Shift+R`, or `null` when a person set none. */
export default function useCaptureShortcut(): string | null {
    const commands = useQuery({
        queryKey: ['commands'],
        queryFn: () => browser.commands.getAll(),
    });
    const command = commands.data?.find(({ name }) => name === TOGGLE_COMMAND);
    return command?.shortcut || null;
}
