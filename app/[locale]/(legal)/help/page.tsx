import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { HELP_SLUGS, helpHref } from '@/lib/help';
import { ContactBox } from './ContactBox';
import styles from './help.module.css';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Help' });
  return { title: t('meta.title'), description: t('meta.description') };
}

export default async function HelpPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'Help' });

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <h1>{t('title')}</h1>
        <p className={styles.lead}>{t('subtitle')}</p>
      </header>

      <ul className={styles.articles}>
        {HELP_SLUGS.map(slug => (
          <li key={slug}>
            <Link href={helpHref(locale, slug)} className={styles.article}>
              <span className={styles.articleTitle}>{t(`articles.${slug}.title`)}</span>
              <span className={styles.articleSummary}>{t(`articles.${slug}.summary`)}</span>
              <span className={styles.arrow} aria-hidden="true">→</span>
            </Link>
          </li>
        ))}
      </ul>

      <ContactBox title={t('contactTitle')} text={t('contactText')} link={t('contactLink')} locale={locale} />
    </div>
  );
}
