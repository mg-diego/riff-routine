"use client";

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { isGuestUser } from '@/lib/demo';
import { supabase } from '@/lib/supabase';
import { useEffect, useState, useRef, useCallback } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useAppEvent } from '@/hooks/useAppEvent';
import { APP_EVENTS } from '@/lib/events';
import { isAdminEmail } from '@/lib/admin';
import { TEACHER_MODE_ENABLED } from '@/lib/features';
import { SubscriptionTier } from '@/lib/constants';
import { cx } from '@/lib/cx';
import { setSidebarCollapsed, useSidebarCollapsed } from '@/lib/sidebar';
import styles from './Navbar.module.css';

type Tier = SubscriptionTier;
type AppMode = 'student' | 'teacher';

const TIER_LABEL: Record<Tier, string> = { free: 'Free', pro: 'Pro', lifetime: 'Lifetime' };

// 16px outline icons, one set for the whole sidebar
const icon = (d: React.ReactNode) => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const ICONS: Record<string, React.ReactNode> = {
    '/home': icon(<><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></>),
    '/practice': icon(<><circle cx="12" cy="12" r="9" /><path d="m10 8.5 5 3.5-5 3.5z" /></>),
    '/library': icon(<><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" /></>),
    '/routines': icon(<><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6h.01M4 12h.01M4 18h.01" /></>),
    '/backing-tracks': icon(<><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></>),
    '/training': icon(<><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></>),
    '/stats': icon(<><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>),
    '/theory': icon(<><path d="M2 5h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z" /><path d="M22 5h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z" /></>),
    '/teacher/home': icon(<><rect x="3" y="3" width="7" height="9" /><rect x="14" y="3" width="7" height="5" /><rect x="14" y="12" width="7" height="9" /><rect x="3" y="16" width="7" height="5" /></>),
    '/teacher/students': icon(<><circle cx="9" cy="8" r="4" /><path d="M2 21v-1a7 7 0 0 1 14 0v1M16 3.5a4 4 0 0 1 0 9M22 21v-1a7 7 0 0 0-4-6.3" /></>),
    '/teacher/assignments': icon(<><path d="M9 11l3 3 8-8" /><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" /></>),
    '/teacher/calendar': icon(<><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>),
};

function Wordmark({ alt }: { alt: string }) {
    return (
        <Link href="/home" className={styles.wordmark}>
            <span className={styles.logo}>
                <Image src="/favicon.ico" alt={alt} fill sizes="24px" style={{ objectFit: 'contain' }} />
            </span>
            <span className={styles.wordmarkText}>Riff<span className={styles.wordmarkTail}>Routine</span></span>
        </Link>
    );
}

function ModeSwitchToggle({ mode, onChange }: { mode: AppMode; onChange: (m: AppMode) => void }) {
    const t = useTranslations('Navbar');
    return (
        <div className={styles.modeSwitch} role="group">
            {(['student', 'teacher'] as AppMode[]).map((m) => (
                <button
                    key={m}
                    onClick={() => onChange(m)}
                    aria-pressed={mode === m}
                    className={cx(styles.modeButton, mode === m && styles.modeButtonActive)}
                >
                    {m === 'student' ? t('modeStudent') : t('modeTeacher')}
                </button>
            ))}
        </div>
    );
}

export default function Navbar() {
    const pathname = usePathname();
    const router = useRouter();
    const t = useTranslations('Navbar');
    const tFooter = useTranslations('Footer');
    const tHelp = useTranslations('Help.links');
    const locale = useLocale();

    const [email, setEmail] = useState<string>('');
    const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
    const [tier, setTier] = useState<Tier>('free');
    const [isTeacher, setIsTeacher] = useState(false);
    const [appMode, setAppMode] = useState<AppMode>('student');
    const [isGuest, setIsGuest] = useState(false);
    const [showAccountMenu, setShowAccountMenu] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false); // phone: the full-screen nav sheet
    const inRoom = /^(\/[a-z]{2})?\/practice$/.test(pathname);
    const collapsed = useSidebarCollapsed(inRoom); // desktop: icon rail instead of the full column
    const accountRef = useRef<HTMLDivElement>(null);

    const toggleCollapsed = () => {
        setShowAccountMenu(false);
        setSidebarCollapsed(!collapsed, inRoom);
    };

    const isProOrLifetime = tier === 'pro' || tier === 'lifetime';

    const getUser = useCallback(async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        setIsGuest(isGuestUser(user));
        if (user.email) setEmail(user.email);

        const { data: profile } = await supabase
            .from('profiles')
            .select('avatar_url, subscription_tier')
            .eq('id', user.id)
            .single();

        if (profile?.avatar_url) setAvatarUrl(profile.avatar_url);
        if (profile?.subscription_tier) setTier(profile.subscription_tier as Tier);

        // Only active teacher profiles show the toggle (and only while teacher mode is enabled)
        const { data: teacherProfile } = TEACHER_MODE_ENABLED
            ? await supabase
                .from('teacher_profiles')
                .select('id')
                .eq('id', user.id)
                .eq('is_active', true)
                .maybeSingle()
            : { data: null };

        if (teacherProfile) {
            setIsTeacher(true);
            const savedMode = localStorage.getItem('rr_app_mode') as AppMode | null;
            if (savedMode === 'teacher') setAppMode('teacher');
        } else {
            setIsTeacher(false);
            setAppMode('student');
            localStorage.setItem('rr_app_mode', 'student');
        }
    }, []);

    // Initial load
    useEffect(() => { getUser(); }, [getUser]);

    // Listen for teacher mode activation/deactivation from Profile page
    useAppEvent(APP_EVENTS.TEACHER_MODE_CHANGED, getUser);

    // Close the account menu on outside click
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
                setShowAccountMenu(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Navigating closes the phone sheet and the account menu
    useEffect(() => {
        setMenuOpen(false);
        setShowAccountMenu(false);
    }, [pathname]);

    // The open sheet owns the scroll on a phone
    useEffect(() => {
        document.body.style.overflow = menuOpen ? 'hidden' : '';
        return () => { document.body.style.overflow = ''; };
    }, [menuOpen]);

    const handleModeChange = (m: AppMode) => {
        setAppMode(m);
        localStorage.setItem('rr_app_mode', m);
        router.push(m === 'teacher' ? '/teacher/home' : '/home');
    };

    const handleLogout = async () => {
        // A guest leaves this browser only: the demo account, if that's what it is, is shared
        await supabase.auth.signOut(isGuest ? { scope: 'local' } : undefined);
        router.push('/login');
    };

    const studentLinks = [
        { name: t('links.home'), path: '/home' },
        { name: t('links.practice'), path: '/practice' },
        { name: t('links.library'), path: '/library' },
        { name: t('links.routines'), path: '/routines' },
        { name: t('links.backingTracks'), path: '/backing-tracks' },
        { name: t('links.training'), path: '/training' },
        { name: t('links.theory'), path: '/theory' },
        { name: t('links.stats'), path: '/stats' },
    ];

    const teacherLinks = [
        { name: t('links.teacherDashboard'), path: '/teacher/home' },
        { name: t('links.students'), path: '/teacher/students' },
        { name: t('links.assignments'), path: '/teacher/assignments' },
        { name: t('links.calendar'), path: '/teacher/calendar' },
    ];

    const navLinks = appMode === 'teacher' ? teacherLinks : studentLinks;
    const accountName = isGuest ? t('guest') : email;
    const pathWithoutLocale = pathname.replace(/^\/[a-z]{2}(?=\/|$)/, '') || '/';
    const isActive = (path: string) => pathWithoutLocale === path || pathWithoutLocale.startsWith(path + '/');

    return (
        <aside className={cx(
            styles.sidebar,
            menuOpen && styles.sidebarOpen,
            collapsed && styles.collapsed,
            appMode === 'teacher' && styles.teacherMode,
        )}>

            {/* ── Wordmark, the desktop collapse toggle and the phone's menu button ── */}
            <div className={styles.head}>
                <Wordmark alt={t('logoAlt')} />
                <button
                    className={styles.collapseButton}
                    onClick={toggleCollapsed}
                    aria-expanded={!collapsed}
                    aria-controls="app-nav"
                    aria-label={collapsed ? t('expandMenu') : t('collapseMenu')}
                    title={collapsed ? t('expandMenu') : t('collapseMenu')}
                >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="4" width="18" height="16" rx="2" />
                        <path d="M9 4v16" />
                        {collapsed ? <path d="m13.5 10 2 2-2 2" /> : <path d="m16 10-2 2 2 2" />}
                    </svg>
                </button>
                <button
                    className={styles.menuButton}
                    onClick={() => setMenuOpen(o => !o)}
                    aria-expanded={menuOpen}
                    aria-controls="app-nav"
                    aria-label="Menu"
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                        {menuOpen ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
                    </svg>
                </button>
            </div>

            <div id="app-nav" className={styles.body}>

                {/* Mode toggle — only when teacher profile is active */}
                {isProOrLifetime && isTeacher && (
                    <ModeSwitchToggle mode={appMode} onChange={handleModeChange} />
                )}

                {/* ── Nav links ── */}
                <nav aria-label="Main">
                    <ul className={styles.list}>
                        {navLinks.map((link) => {
                            const active = isActive(link.path);
                            return (
                                <li key={link.path}>
                                    <Link
                                        href={link.path}
                                        aria-current={active ? 'page' : undefined}
                                        title={collapsed ? link.name : undefined}
                                        className={cx(styles.link, active && styles.linkActive)}
                                    >
                                        {ICONS[link.path]}
                                        <span className={styles.label}>{link.name}</span>
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </nav>

                <div className={styles.foot}>
                    {/* Activate teacher CTA — pro/lifetime but no active teacher profile */}
                    {TEACHER_MODE_ENABLED && isProOrLifetime && !isTeacher && (
                        <Link href="/profile#teacher" className={styles.footLink}>
                            {t('activateTeacher')}
                        </Link>
                    )}

                    {tier === 'free' && (
                        <Link href="/pro" className={styles.upgradeLink} title={collapsed ? t('upgradePro') : undefined}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                            </svg>
                            <span className={styles.label}>{t('upgradePro')}</span>
                        </Link>
                    )}

                    {/* ── Account row + menu ── */}
                    <div className={styles.account} ref={accountRef}>
                        <button
                            className={styles.accountButton}
                            onClick={() => setShowAccountMenu(s => !s)}
                            aria-expanded={showAccountMenu}
                            aria-haspopup="menu"
                            title={collapsed ? accountName : undefined}
                        >
                            <span className={styles.avatar}>
                                {avatarUrl ? (
                                    <Image src={avatarUrl} alt="" fill sizes="28px" style={{ objectFit: 'cover' }} />
                                ) : (
                                    <span className={styles.initial}>{accountName ? accountName[0] : 'U'}</span>
                                )}
                            </span>
                            <span className={styles.accountEmail}>{accountName}</span>
                            <span className={cx(styles.tierChip, tier !== 'free' && styles.tierChipPaid)}>{TIER_LABEL[tier]}</span>
                        </button>

                        {showAccountMenu && (
                            <div className={styles.menu} role="menu">
                                <Link href={isGuest ? '/login?mode=signup' : '/profile'} role="menuitem" className={styles.menuItem} onClick={() => setShowAccountMenu(false)}>
                                    {isGuest ? t('createAccount') : t('profile')}
                                </Link>

                                {/* Admin link: only for the configured admin users */}
                                {isAdminEmail(email) && (
                                    <Link href={`/${locale}/admin`} role="menuitem" className={styles.menuItem} onClick={() => setShowAccountMenu(false)}>
                                        Admin Panel
                                    </Link>
                                )}

                                <button role="menuitem" onClick={handleLogout} className={cx(styles.menuItem, styles.menuItemDanger)}>
                                    {t('logout')}
                                </button>
                            </div>
                        )}
                    </div>

                    <div className={styles.legal}>
                        <Link href={`/${locale}/help`}>{tHelp('help')}</Link>
                        <Link href="/privacy">{tFooter('privacy')}</Link>
                        <Link href="/terms">{tFooter('terms')}</Link>
                        <Link href="/contact">{tFooter('contact')}</Link>
                    </div>
                </div>
            </div>
        </aside>
    );
}
