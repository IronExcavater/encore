import { AppError } from '@/shared/AppError';
import { describeError } from '@/shared/describeError';

type ErrorPageProps = {
    error: unknown;
    onRetry?: () => void;
};

export default function ErrorPage({ error, onRetry }: ErrorPageProps) {
    const message = describeError(AppError.from(error));

    return (
        <div className="flex h-full flex-col items-center justify-center gap-3 p-4 text-center text-medium">
            <p>{message}</p>
            {onRetry && (
                <button
                    type="button"
                    onClick={onRetry}
                    className="rounded-small border border-default px-3 py-1"
                >
                    Try again
                </button>
            )}
        </div>
    );
}
