import Button from '@encore/ui/Button';
import Notice from '@encore/ui/Notice';

import { AppError } from '@/shared/AppError';
import { describeError } from '@/shared/describeError';

type ErrorPageProps = {
    error: unknown;
    onRetry?: () => void;
};

export default function ErrorPage({ error, onRetry }: ErrorPageProps) {
    const { title, detail } = describeError(AppError.from(error));

    return (
        <div className="flex h-full flex-col items-start justify-center gap-3 p-6">
            <Notice tone="negative" detail={detail}>
                {title}
            </Notice>
            {onRetry && <Button onClick={onRetry}>Try again</Button>}
        </div>
    );
}
