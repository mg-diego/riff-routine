import { useLocale } from 'next-intl';

/** "3 days ago" in the page's language, without extra strings. */
export function useTimeAgo() {
    const locale = useLocale();
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    return (iso: string) => {
        const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
        if (mins < 60) return rtf.format(-Math.max(1, mins), 'minute');
        const hours = Math.round(mins / 60);
        if (hours < 24) return rtf.format(-hours, 'hour');
        const days = Math.round(hours / 24);
        if (days < 30) return rtf.format(-days, 'day');
        return rtf.format(-Math.round(days / 30), 'month');
    };
}
