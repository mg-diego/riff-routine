"use client";

// Link from the app to a help article. Opens in a new tab: leaving the practice room would end the session.

import { useLocale } from 'next-intl';
import { helpHref, type HelpArticle, type HelpSection } from '@/lib/help';

export function HelpLink<A extends HelpArticle>({ article, section, className, children, title }: {
    article: A;
    section?: HelpSection<A>;
    className?: string;
    title?: string;
    children: React.ReactNode;
}) {
    const locale = useLocale();
    return (
        <a href={helpHref(locale, article, section)} target="_blank" rel="noopener" className={className} title={title}>
            {children}
        </a>
    );
}
