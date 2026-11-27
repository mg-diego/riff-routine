import { cx } from '@/lib/cx';
import styles from './RunDots.module.css';

/** Clean runs done towards the current milestone: ●●○ */
export function RunDots({ done, total, size = 'sm' }: { done: number; total: number; size?: 'sm' | 'lg' }) {
    return (
        <span className={cx(styles.dots, size === 'lg' && styles.lg)} role="img" aria-label={`${Math.min(done, total)}/${total}`}>
            {Array.from({ length: total }).map((_, i) => (
                <span key={i} className={cx(styles.dot, i < done && styles.on)} />
            ))}
        </span>
    );
}
