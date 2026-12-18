// Help centre: the articles at /help and the sections of each, in order.
// Text lives in messages (`Help.articles.<slug>`); section ids are anchors the app links to, so they never change with the language.

export const HELP_ARTICLES = {
    connect: ['need', 'setup', 'pedalboard', 'mic', 'problems'],
    evaluation: ['how', 'score', 'mismatch'],
} as const;

export type HelpArticle = keyof typeof HELP_ARTICLES;
export type HelpSection<A extends HelpArticle> = (typeof HELP_ARTICLES)[A][number];

export const HELP_SLUGS = Object.keys(HELP_ARTICLES) as HelpArticle[];

export function isHelpArticle(slug: string): slug is HelpArticle {
    return slug in HELP_ARTICLES;
}

/** Link to an article (and one of its sections), with the locale so it works from a new tab. */
export function helpHref<A extends HelpArticle>(locale: string, article?: A, section?: HelpSection<A>): string {
    if (!article) return `/${locale}/help`;
    return `/${locale}/help/${article}${section ? `#${section}` : ''}`;
}
