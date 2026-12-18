import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { HELP_ARTICLES, HELP_SLUGS, helpHref, isHelpArticle } from '@/lib/help';
import { ContactBox } from '../ContactBox';
import styles from '../help.module.css';

type Params = Promise<{ locale: string; article: string }>;

export function generateStaticParams() {
  return HELP_SLUGS.map(article => ({ article }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, article } = await params;
  if (!isHelpArticle(article)) return {};
  const t = await getTranslations({ locale, namespace: 'Help' });
  return {
    title: t('meta.articleTitle', { title: t(`articles.${article}.title`) }),
    description: t(`articles.${article}.summary`),
  };
}

/** A section's text: paragraphs, then optional numbered steps and a bullet list, each an array in messages. */
type SectionText = { title: string; body?: string[]; steps?: string[]; list?: string[]; after?: string[] };

export default async function HelpArticlePage({ params }: { params: Params }) {
  const { locale, article } = await params;
  if (!isHelpArticle(article)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'Help' });

  const sections = HELP_ARTICLES[article].map(id => ({ id, ...(t.raw(`articles.${article}.sections.${id}`) as SectionText) }));
  const others = HELP_SLUGS.filter(s => s !== article);

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <Link href={helpHref(locale)} className={styles.kicker}>{t('title')}</Link>
        <h1 className={styles.articleH1}>{t(`articles.${article}.title`)}</h1>
        <p className={styles.lead}>{t(`articles.${article}.intro`)}</p>
      </header>

      <nav className={styles.toc} aria-label={t('onThisPage')}>
        <p className={styles.tocLabel}>{t('onThisPage')}</p>
        <ol>
          {sections.map(s => <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>)}
        </ol>
      </nav>

      {sections.map(s => (
        <section key={s.id} id={s.id} className={styles.section}>
          <h2 className={styles.sectionTitle}>{s.title}</h2>
          {s.body?.map((p, i) => <p key={i} className={styles.text}>{p}</p>)}
          {s.steps && <ol className={styles.steps}>{s.steps.map((p, i) => <li key={i}>{p}</li>)}</ol>}
          {s.list && <ul className={styles.list}>{s.list.map((p, i) => <li key={i}>{p}</li>)}</ul>}
          {s.after?.map((p, i) => <p key={i} className={styles.text}>{p}</p>)}
        </section>
      ))}

      {others.length > 0 && (
        <nav className={styles.more} aria-label={t('more')}>
          <p className={styles.tocLabel}>{t('more')}</p>
          <ul className={styles.articles}>
            {others.map(slug => (
              <li key={slug}>
                <Link href={helpHref(locale, slug)} className={styles.article}>
                  <span className={styles.articleTitle}>{t(`articles.${slug}.title`)}</span>
                  <span className={styles.articleSummary}>{t(`articles.${slug}.summary`)}</span>
                  <span className={styles.arrow} aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <ContactBox title={t('contactTitle')} text={t('contactText')} link={t('contactLink')} locale={locale} />
    </div>
  );
}
