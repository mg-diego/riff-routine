import Link from 'next/link';
import styles from './help.module.css';

/** Closing box of every help page: where to go when the answer isn't here. */
export function ContactBox({ title, text, link, locale }: { title: string; text: string; link: string; locale: string }) {
  return (
    <aside className={styles.contact}>
      <p className={styles.contactTitle}>{title}</p>
      <p className={styles.contactText}>{text}</p>
      <Link href={`/${locale}/contact`} className={styles.contactLink}>{link}</Link>
    </aside>
  );
}
