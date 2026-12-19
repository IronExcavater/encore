import { useEffect, useState, type ReactNode } from 'react';

import { Check, Copy } from '@encore/icons';

import Button from '../components/Button/Button';
import ScrollArea from '../components/ScrollArea/ScrollArea';
import Text from '../components/Text/Text';
import Tooltip from '../components/Tooltip/Tooltip';
import { lowlight, nameLanguage } from './codeHighlight';

// The check mark stays long enough to read, then the button can copy again.
const COPIED_DELAY = 2000;

type HighlightNode = ReturnType<typeof lowlight.highlight>['children'][number];

type CodeBlockProps = {
    node: { attrs: Record<string, unknown>; textContent: string };
};

function renderTokens(nodes: readonly HighlightNode[]): ReactNode[] {
    return nodes.map((node, index) => {
        if (node.type === 'text') return node.value;
        if (node.type !== 'element') return null;
        const classes = node.properties['className'];
        return (
            <span
                key={index}
                className={Array.isArray(classes) ? classes.join(' ') : ''}
            >
                {renderTokens(node.children)}
            </span>
        );
    });
}

/** A code block in formatted text: its file name and language, its code with syntax colours, and a copy button. */
export default function CodeBlock({ node }: CodeBlockProps) {
    const [copied, setCopied] = useState(false);
    const code = node.textContent;
    const language =
        typeof node.attrs['language'] === 'string'
            ? node.attrs['language']
            : null;
    const title =
        typeof node.attrs['title'] === 'string' ? node.attrs['title'] : null;
    const isKnown = language !== null && lowlight.registered(language);
    const tokens = isKnown
        ? renderTokens(lowlight.highlight(language, code).children)
        : code;
    const languageName =
        language && language !== 'plaintext' ? nameLanguage(language) : null;

    useEffect(() => {
        if (!copied) return;
        const timer = setTimeout(() => setCopied(false), COPIED_DELAY);
        return () => clearTimeout(timer);
    }, [copied]);

    const copyCode = () => {
        void navigator.clipboard
            .writeText(code)
            .then(() => setCopied(true))
            .catch(console.error);
    };

    const copyLabel = copied ? 'Copied' : 'Copy code';
    const heading = title ?? languageName;
    const copyButton = (
        <Tooltip label={copyLabel}>
            <Button
                variant="tertiary"
                size="small"
                icon={copied ? <Check /> : <Copy />}
                aria-label={copyLabel}
                onClick={copyCode}
            />
        </Tooltip>
    );
    return (
        <div data-part="code-block" data-language={language ?? undefined}>
            {heading && (
                <div data-part="code-header">
                    <Text inline data-part="code-title">
                        {heading}
                    </Text>
                    {title && languageName && (
                        <Text inline data-part="code-language">
                            {languageName}
                        </Text>
                    )}
                    {copyButton}
                </div>
            )}
            {/* A long line of code scrolls under the library's bar, so a narrow box never spills. */}
            <ScrollArea orientation="horizontal">
                <pre>
                    <code>{tokens}</code>
                </pre>
            </ScrollArea>
            {/* With nothing to name, a header would be empty, so the button sits beside the first line. */}
            {!heading && <span data-part="code-copy">{copyButton}</span>}
        </div>
    );
}
