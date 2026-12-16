'use client';

import { FirstAidKitIcon } from '@phosphor-icons/react/dist/ssr/FirstAidKit';
import { HospitalIcon } from '@phosphor-icons/react/dist/ssr/Hospital';
import { CalendarDotsIcon } from '@phosphor-icons/react/dist/ssr/CalendarDots';
import { ClipboardTextIcon } from '@phosphor-icons/react/dist/ssr/ClipboardText';
import { FileTextIcon } from '@phosphor-icons/react/dist/ssr/FileText';
import { SquaresFourIcon } from '@phosphor-icons/react/dist/ssr/SquaresFour';
import { ChatCircleTextIcon } from '@phosphor-icons/react/dist/ssr/ChatCircleText';
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/ssr/MagnifyingGlass';
import { GearSixIcon } from '@phosphor-icons/react/dist/ssr/GearSix';
import { SparkleIcon } from '@phosphor-icons/react/dist/ssr/Sparkle';
import { UsersThreeIcon } from '@phosphor-icons/react/dist/ssr/UsersThree';
import { MelyBrand } from '@/components/MelyBrand';
import Link from 'next/link';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  Trash2,
} from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  canAccessAdminPath,
  canAccessEstablishmentPath,
  hasEstablishmentCapability,
  workspaceHomeForRole,
} from '@/lib/access-control';
import { api, getApiCacheSync, primeApiCache, subscribeApiCache } from '@/lib/api';
import { establishmentDashboardPath } from '@/lib/establishment-context';
import { formatDateTime } from '@/lib/format';
import { candidateAreaLabel } from '@/lib/grammar';
import { roleLabel } from '@/lib/labels';
import { getCandidateMissionPath } from '@/lib/mission-links';
import {
  clearNotificationsCache,
  confirmNotificationDelete,
  confirmNotificationRead,
  confirmNotificationsRead,
  confirmNotificationsClear,
  normalizeNotifications,
  primeNotificationsCache,
  removeNotificationFromCache,
  restoreNotificationInCache,
  restoreNotificationsCache,
} from '@/lib/notification-cache';
import { formatNotificationText } from '@/lib/notification-text';
import type { CandidateDashboardData, Conversation, EstablishmentBillingStatus, EstablishmentDashboardData, Notification, Profile, UserRole } from '@/lib/types';
import { useAutoRefresh } from '@/lib/use-auto-refresh';
import { useAuth } from './AuthProvider';
import { useOptionalEstablishments } from './EstablishmentSelector';
import { ProfileAvatar } from './ProfileAvatar';
import { errorMessage } from '@/lib/user-facing';

type NavItem = {
  href: string;
  label: string;
  mobileLabel: string;
  icon: typeof SquaresFourIcon;
};

const candidateNav: NavItem[] = [
  { href: '/app/dashboard', label: 'Tableau de bord', mobileLabel: 'Accueil', icon: SquaresFourIcon },
  { href: '/app/agenda', label: 'Agenda', mobileLabel: 'Agenda', icon: CalendarDotsIcon },
  { href: '/app/current-missions', label: 'Missions en cours', mobileLabel: 'Missions', icon: FirstAidKitIcon },
  { href: '/app/search', label: 'Annonces et candidatures', mobileLabel: 'Annonces', icon: MagnifyingGlassIcon },
  { href: '/app/messages', label: 'Messagerie', mobileLabel: 'Messages', icon: ChatCircleTextIcon },
];

const establishmentNav: NavItem[] = [
  { href: '/establishment/dashboard', label: 'Tableau de bord', mobileLabel: 'Accueil', icon: SquaresFourIcon },
  { href: '/establishment/agenda', label: 'Agenda', mobileLabel: 'Agenda', icon: CalendarDotsIcon },
  { href: '/establishment/missions', label: 'Annonces et candidatures', mobileLabel: 'Annonces', icon: ClipboardTextIcon },
  { href: '/establishment/current-missions', label: 'Missions en cours', mobileLabel: 'Missions', icon: FirstAidKitIcon },
  { href: '/establishment/messages', label: 'Messagerie', mobileLabel: 'Messages', icon: ChatCircleTextIcon },
];

const adminNav: NavItem[] = [
  { href: '/admin/dashboard', label: 'Dashboard', mobileLabel: 'Accueil', icon: SquaresFourIcon },
  { href: '/admin/users', label: 'Utilisateurs', mobileLabel: 'Utilisateurs', icon: UsersThreeIcon },
  { href: '/admin/documents', label: 'Documents', mobileLabel: 'Documents', icon: FileTextIcon },
  { href: '/admin/establishments', label: 'Établissements', mobileLabel: 'Établissements', icon: HospitalIcon },
  { href: '/admin/missions', label: 'Missions', mobileLabel: 'Missions', icon: FirstAidKitIcon },
  { href: '/admin/matching', label: 'Matching', mobileLabel: 'Matching', icon: SparkleIcon },
];

const supportNav: NavItem[] = [
  { href: '/admin/account', label: 'Mon compte', mobileLabel: 'Compte', icon: GearSixIcon },
];

const WARMED_PATH_TTL_MS = 60_000;
const warmedPaths = new Map<string, number>();

function warmApi(paths: string[]) {
  const now = Date.now();
  paths.forEach((path) => {
    const warmedAt = warmedPaths.get(path);
    if (warmedAt && now - warmedAt < WARMED_PATH_TTL_MS) return;
    warmedPaths.set(path, now);
    api.preload(path);
  });
}

function idleWarm(paths: string[]) {
  if (typeof window === 'undefined') return;

  const warm = () => warmApi(paths);
  const idleWindow = window as Window & {
    requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };

  if (idleWindow.requestIdleCallback && idleWindow.cancelIdleCallback) {
    const id = idleWindow.requestIdleCallback(warm, { timeout: 1800 });
    return () => idleWindow.cancelIdleCallback?.(id);
  }

  const id = window.setTimeout(warm, 500);
  return () => window.clearTimeout(id);
}

function prefetchRoutes(router: ReturnType<typeof useRouter>, hrefs: string[]) {
  hrefs.forEach((href) => router.prefetch(href));
}

function primeCandidateDashboard(data: CandidateDashboardData) {
  primeApiCache('/me/profile', data.profile);
  primeApiCache('/me/documents', data.documents);
  primeApiCache('/me/applications', data.applications);
  primeApiCache('/conversations', data.conversations);
  primeNotificationsCache(data.notifications);
}

function primeEstablishmentDashboard(data: EstablishmentDashboardData, warmBilling: boolean) {
  if (data.establishment) {
    primeApiCache(`/establishment/applications?establishmentId=${data.establishment.id}`, data.applications);
    primeApiCache(`/missions/mine?establishmentId=${data.establishment.id}`, data.missions);
    if (warmBilling) {
      warmApi([`/billing/establishments/${data.establishment.id}/status`]);
    }
  }
}

function warmCandidateWorkspace() {
  void api.get<CandidateDashboardData>('/me/dashboard')
    .then(primeCandidateDashboard)
    .catch(() => undefined);
  void api.get<Conversation[]>('/conversations')
    .then((items) => items.slice(0, 3).forEach((item) => api.preload(`/conversations/${item.id}/messages`)))
    .catch(() => undefined);
  warmApi([
    '/missions?limit=50',
    '/me/profile',
    '/me/documents',
    '/me/applications',
    '/conversations',
    '/notifications',
  ]);
}

function warmEstablishmentWorkspace({
  establishmentId,
  canViewRecruitment,
  canManageBilling,
}: {
  establishmentId?: string;
  canViewRecruitment: boolean;
  canManageBilling: boolean;
}) {
  if (establishmentId && canViewRecruitment) {
    void api.get<EstablishmentDashboardData>(establishmentDashboardPath(establishmentId))
      .then((data) => primeEstablishmentDashboard(data, canManageBilling))
      .catch(() => undefined);
    warmApi([`/missions/mine?establishmentId=${establishmentId}`]);
  }
  if (establishmentId && canManageBilling) {
    warmApi([`/billing/establishments/${establishmentId}/status`]);
  }
  void api.get<Conversation[]>('/conversations')
    .then((items) => items.slice(0, 3).forEach((item) => api.preload(`/conversations/${item.id}/messages`)))
    .catch(() => undefined);
  warmApi([
    '/establishments/me',
    '/conversations',
    '/notifications',
  ]);
}

function warmPathsForRoute(
  area: 'candidate' | 'establishment' | 'admin',
  href: string,
  establishmentId?: string,
) {
  if (area === 'candidate') {
    if (href === '/app/dashboard') return ['/me/dashboard'];
    if (href === '/app/search') return ['/missions?limit=50'];
    if (href === '/app/profile') return ['/me/profile', '/me/documents'];
    if (href === '/app/notifications') return ['/notifications'];
    if (href === '/app/messages') return ['/conversations'];
    if (href === '/app/agenda' || href === '/app/current-missions' || href === '/app/missions') {
      return ['/me/applications', '/conversations'];
    }
  }

  if (area === 'establishment') {
    const dashboardPath = establishmentId ? establishmentDashboardPath(establishmentId) : null;
    if (href === '/establishment/dashboard') return dashboardPath ? [dashboardPath] : ['/establishments/me'];
    if (href === '/establishment/missions/new') {
      return dashboardPath ? [dashboardPath, '/establishments/me'] : ['/establishments/me'];
    }
    if (href === '/establishment/notifications') return ['/notifications'];
    if (href === '/establishment/messages') return ['/conversations'];
    if (
      href === '/establishment/agenda' ||
      href === '/establishment/missions' ||
      href === '/establishment/current-missions' ||
      href === '/establishment/onboarding'
    ) {
      return dashboardPath ? [dashboardPath, '/conversations'] : ['/establishments/me', '/conversations'];
    }
  }

  return [];
}

function areaLabel(
  area: 'candidate' | 'establishment' | 'admin',
  profile?: Pick<Profile, 'candidateGender'> | null,
  role?: UserRole,
) {
  if (area === 'candidate') return candidateAreaLabel(profile);
  if (area === 'establishment') return 'Espace établissement';
  if (role === 'MEDILINK_SUPPORT') return 'Support Mely';
  return 'Administration';
}

function initials(email?: string) {
  if (!email) return 'M';
  return email.slice(0, 1).toUpperCase();
}

function profileHref(area: 'candidate' | 'establishment' | 'admin', role?: UserRole) {
  if (area === 'candidate') return '/app/profile';
  if (area === 'establishment') {
    return hasEstablishmentCapability(role, 'manage_establishment')
      ? '/establishment/onboarding'
      : null;
  }
  return role === 'MEDILINK_ADMIN' ? '/admin/users' : null;
}

function accountHref(area: 'candidate' | 'establishment' | 'admin') {
  if (area === 'candidate') return '/app/account';
  if (area === 'establishment') return '/establishment/account';
  return '/admin/account';
}

function homeHref(area: 'candidate' | 'establishment' | 'admin', role?: UserRole) {
  if (area === 'candidate') return '/app/dashboard';
  return workspaceHomeForRole(role);
}

function getNotificationLink(
  notification: Notification,
  area: 'candidate' | 'establishment' | 'admin',
  role?: UserRole,
) {
  if (!notification.data) return null;
  const data = notification.data as Record<string, any>;
  if (data.conversationId) {
    if (area === 'candidate') return `/app/messages?id=${data.conversationId}`;
    if (area === 'establishment') return `/establishment/messages?id=${data.conversationId}`;
  }
  if (data.missionId) {
    if (area === 'candidate') return getCandidateMissionPath(String(data.missionId));
    if (area === 'establishment' && hasEstablishmentCapability(role, 'view_recruitment')) {
      return '/establishment/missions?tab=applications';
    }
  }
  return null;
}

function getNotificationBody(notification: Notification, conversations: Conversation[], area?: 'candidate' | 'establishment' | 'admin') {
  if (notification.type === 'NEW_MESSAGE' && notification.data) {
    const data = notification.data as Record<string, any>;
    const conv = conversations.find(c => c.id === data.conversationId);
    if (conv) {
      if (area === 'establishment') {
        const candidateProfile = conv.application?.candidate?.profile;
        const candidateName = candidateProfile
          ? [candidateProfile.firstName, candidateProfile.lastName].filter(Boolean).join(' ')
          : '';
        return `Vous avez reçu un nouveau message de ${candidateName || 'votre candidat'}.`;
      }
      return `Vous avez reçu un nouveau message de ${conv.establishment?.name || 'l\'établissement'}.`;
    }
  }
  return formatNotificationText(notification.body);
}

function getNotificationLinkLabel(notification: Notification, area: 'candidate' | 'establishment' | 'admin') {
  if (!notification.data) return '';
  const data = notification.data as Record<string, any>;
  if (data.conversationId) {
    return 'Voir la conversation';
  }
  if (data.missionId) {
    if (area === 'establishment') return 'Voir les candidatures';
    return 'Suivre la mission';
  }
  return '';
}

type PublicationCreditSummary = {
  available: number;
  establishments: Array<{ id: string; name: string; availableCredits: number }>;
};

export function AppShell({
  children,
  area,
}: {
  children: React.ReactNode;
  area: 'candidate' | 'establishment' | 'admin';
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const establishmentContext = useOptionalEstablishments();
  const selectedEstablishment = establishmentContext?.primary || null;
  const selectedEstablishmentId = selectedEstablishment?.id;
  const canViewRecruitment = hasEstablishmentCapability(user?.role, 'view_recruitment');
  const canCreateMission = hasEstablishmentCapability(user?.role, 'create_mission');
  const canManageBilling = hasEstablishmentCapability(user?.role, 'manage_billing');
  const [candidateProfile, setCandidateProfile] = useState<Profile | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [publicationCredits, setPublicationCredits] = useState<PublicationCreditSummary>({ available: 0, establishments: [] });
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const notificationsRef = useRef<HTMLDivElement | null>(null);
  const creditsRef = useRef<HTMLDivElement | null>(null);
  const nav = useMemo(() => {
    if (area === 'candidate') return candidateNav;
    if (area === 'establishment') {
      return establishmentNav.filter((item) => canAccessEstablishmentPath(user?.role, item.href));
    }
    if (user?.role === 'MEDILINK_SUPPORT') return supportNav;
    return adminNav.filter((item) => canAccessAdminPath(user?.role, item.href));
  }, [area, user?.role]);
  const userProfileHref = profileHref(area, user?.role);
  const userAccountHref = accountHref(area);
  const userHomeHref = homeHref(area, user?.role);
  const unreadNotifications = notifications.filter((notification) => !notification.readAt).length;
  const candidateName = area === 'candidate'
    ? [candidateProfile?.firstName, candidateProfile?.lastName].filter(Boolean).join(' ').trim()
    : '';
  const accountName = candidateName || user?.email || 'Utilisateur';
  const establishmentPhoto = selectedEstablishment?.photos?.find((photo) => photo.isPrimary && photo.url)?.url
    || selectedEstablishment?.photos?.find((photo) => photo.url)?.url
    || selectedEstablishment?.logoUrl;
  const accountAvatar = area === 'candidate'
    ? <ProfileAvatar src={candidateProfile?.avatarUrl} name={accountName} className="avatar" decorative />
    : <span className="avatar">{initials(user?.email)}</span>;

  const [resendingEmail, setResendingEmail] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState<string | null>(null);
  const [verificationError, setVerificationError] = useState<string | null>(null);

  async function handleResendVerification() {
    setResendingEmail(true);
    setVerificationMessage(null);
    setVerificationError(null);
    try {
      const result = await api.post<{ message: string }>('/auth/resend-verification', {});
      setVerificationMessage(result.message);
    } catch (err) {
      setVerificationError(errorMessage(err) || 'Impossible de renvoyer le mail.');
    } finally {
      setResendingEmail(false);
    }
  }

  async function onLogout() {
    setMobileNavOpen(false);
    setAccountMenuOpen(false);
    setNotificationsOpen(false);
    setCreditsOpen(false);
    await logout();
    router.push('/login');
  }

  const loadNotifications = useCallback(async (options: { silent?: boolean; reload?: boolean } = {}) => {
    if (area === 'admin') return;

    if (!options.silent) setNotificationsLoading(true);
    setNotificationsError(null);
    try {
      setNotifications(normalizeNotifications(options.reload
        ? await api.reload<Notification[]>('/notifications')
        : await api.get<Notification[]>('/notifications')));
    } catch (e) {
      setNotificationsError(errorMessage(e));
    } finally {
      if (!options.silent) setNotificationsLoading(false);
    }
  }, [area]);

  async function deleteNotification(id: string) {
    const deletedNotification = notifications.find((notification) => notification.id === id);
    const deletedIndex = notifications.findIndex((notification) => notification.id === id);

    removeNotificationFromCache(id);
    setNotificationsError(null);

    try {
      await confirmNotificationDelete(id);
    } catch (e) {
      if (deletedNotification) {
        restoreNotificationInCache(deletedNotification, deletedIndex);
      }
      setNotificationsError(errorMessage(e));
    }
  }

  async function deleteAllNotifications() {
    const backupNotifications = [...notifications];
    clearNotificationsCache(backupNotifications);
    setNotificationsError(null);

    try {
      await confirmNotificationsClear();
    } catch (e) {
      restoreNotificationsCache(backupNotifications);
      setNotificationsError(errorMessage(e));
    }
  }

  function openNotification(notification: Notification) {
    setNotificationsOpen(false);
    if (!notification.readAt) void confirmNotificationRead(notification.id);
  }

  async function openNotificationsMenu() {
    await loadNotifications();
    await confirmNotificationsRead();
  }

  function warmRoute(href: string) {
    router.prefetch(href);
    warmApi(warmPathsForRoute(area, href, selectedEstablishmentId));
    if (area === 'candidate') warmCandidateWorkspace();
    if (area === 'establishment') {
      warmEstablishmentWorkspace({
        establishmentId: selectedEstablishmentId,
        canViewRecruitment,
        canManageBilling,
      });
    }
  }

  const loadPublicationCredits = useCallback(async (options: { reload?: boolean } = {}) => {
    if (area !== 'establishment' || !selectedEstablishment || !canManageBilling) {
      setPublicationCredits({ available: 0, establishments: [] });
      return;
    }

    try {
      const path = `/billing/establishments/${selectedEstablishment.id}/status`;
      const cached = getApiCacheSync<EstablishmentBillingStatus>(path);
      const status = options.reload
        ? await api.reload<EstablishmentBillingStatus>(path)
        : cached || await api.get<EstablishmentBillingStatus>(path);
      const visibleCredits = status.availableCredits > 0
        ? [{
            id: selectedEstablishment.id,
            name: selectedEstablishment.name,
            availableCredits: status.availableCredits,
          }]
        : [];
      setPublicationCredits({
        available: status.availableCredits,
        establishments: visibleCredits,
      });
    } catch {
      setPublicationCredits({ available: 0, establishments: [] });
    }
  }, [area, canManageBilling, selectedEstablishment]);

  useEffect(() => {
    function onDocumentClick(event: MouseEvent) {
      if (!accountMenuRef.current?.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (!notificationsRef.current?.contains(event.target as Node)) {
        setNotificationsOpen(false);
      }
      if (!creditsRef.current?.contains(event.target as Node)) {
        setCreditsOpen(false);
      }
    }

    function onEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMobileNavOpen(false);
        setAccountMenuOpen(false);
        setNotificationsOpen(false);
        setCreditsOpen(false);
      }
    }

    document.addEventListener('mousedown', onDocumentClick);
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('mousedown', onDocumentClick);
      document.removeEventListener('keydown', onEscape);
    };
  }, []);

  useEffect(() => {
    setMobileNavOpen(false);
    setNotificationsOpen(false);
    setAccountMenuOpen(false);
    setCreditsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (area === 'admin') {
      setNotifications([]);
      setConversations([]);
      setNotificationsOpen(false);
      setCreditsOpen(false);
      setPublicationCredits({ available: 0, establishments: [] });
      return;
    }

    void loadNotifications();
    api.get<Conversation[]>('/conversations')
      .then(setConversations)
      .catch(() => {});
  }, [area, loadNotifications]);

  useEffect(() => {
    if (area !== 'establishment' || !user || !selectedEstablishmentId || !canManageBilling) {
      setCreditsOpen(false);
      setPublicationCredits({ available: 0, establishments: [] });
      return;
    }

    void loadPublicationCredits();
  }, [area, canManageBilling, loadPublicationCredits, selectedEstablishmentId, user]);

  useAutoRefresh(async () => {
    if (area === 'admin') return;
    const [nextNotifications, nextConversations] = await Promise.all([
      api.reload<Notification[]>('/notifications'),
      api.reload<Conversation[]>('/conversations'),
    ]);
    primeNotificationsCache(nextNotifications);
    setConversations(nextConversations);
    if (area === 'establishment' && canManageBilling) void loadPublicationCredits({ reload: true });
  }, { enabled: Boolean(user) && area !== 'admin' });

  useEffect(() => {
    if (area === 'admin') return;

    const unsubscribeNotifications = subscribeApiCache<Notification[]>('/notifications', (items) => {
      setNotifications(normalizeNotifications(items));
    });
    const unsubscribeConversations = subscribeApiCache<Conversation[]>('/conversations', setConversations);

    return () => {
      unsubscribeNotifications();
      unsubscribeConversations();
    };
  }, [area]);

  useEffect(() => {
    if (area !== 'establishment' || publicationCredits.establishments.length === 0) return;

    const unsubscribeStatus = publicationCredits.establishments.map((establishment) =>
      subscribeApiCache<EstablishmentBillingStatus>(`/billing/establishments/${establishment.id}/status`, () => {
        void loadPublicationCredits();
      }),
    );

    return () => {
      unsubscribeStatus.forEach((unsubscribe) => unsubscribe());
    };
  }, [area, loadPublicationCredits, publicationCredits.establishments]);

  useEffect(() => {
    if (area !== 'candidate' || user?.role !== 'CANDIDATE') {
      setCandidateProfile(null);
      return;
    }

    api.get<Profile>('/me/profile')
      .then(setCandidateProfile)
      .catch(() => setCandidateProfile(null));
  }, [area, user?.role]);

  useEffect(() => {
    if (area !== 'candidate' || user?.role !== 'CANDIDATE') return;
    return subscribeApiCache<Profile>('/me/profile', setCandidateProfile);
  }, [area, user?.role]);

  useEffect(() => {
    if (!user || area === 'admin') return;

    if (area === 'candidate') {
      prefetchRoutes(router, candidateNav.map((item) => item.href));
      return idleWarm(['/me/dashboard', '/missions?limit=50', '/me/profile', '/me/documents', '/me/applications', '/conversations', '/notifications']);
    }

    const establishmentRoutes = canCreateMission
      ? [...nav.map((item) => item.href), '/establishment/missions/new']
      : nav.map((item) => item.href);
    prefetchRoutes(router, establishmentRoutes);

    const paths = ['/establishments/me', '/conversations', '/notifications'];
    if (selectedEstablishmentId && canViewRecruitment) {
      paths.push(establishmentDashboardPath(selectedEstablishmentId));
    }
    if (selectedEstablishmentId && canManageBilling) {
      paths.push(`/billing/establishments/${selectedEstablishmentId}/status`);
    }
    return idleWarm(paths);
  }, [
    area,
    canCreateMission,
    canManageBilling,
    canViewRecruitment,
    nav,
    router,
    selectedEstablishmentId,
    user,
  ]);

  useEffect(() => {
    if (!user || area === 'admin') return;

    const warm = () => {
      if (area === 'candidate') {
        warmCandidateWorkspace();
        return;
      }

      warmEstablishmentWorkspace({
        establishmentId: selectedEstablishmentId,
        canViewRecruitment,
        canManageBilling,
      });
    };

    if (typeof window === 'undefined') return;
    const id = window.setTimeout(warm, 150);
    return () => window.clearTimeout(id);
  }, [area, canManageBilling, canViewRecruitment, selectedEstablishmentId, user]);

  return (
    <div className={`shell shell-${area} ${area === 'admin' ? 'admin-shell' : 'workspace-shell'}`}>
      <aside className={`sidebar ${mobileNavOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-head">
          <Link
            href={userHomeHref}
            className="brand"
            onFocus={() => warmRoute(userHomeHref)}
            onMouseEnter={() => warmRoute(userHomeHref)}
          >
            <MelyBrand />
          </Link>
          {area !== 'admin' ? (
            <span className="sidebar-context">{areaLabel(area, candidateProfile, user?.role)}</span>
          ) : null}
          {area === 'establishment' && selectedEstablishment ? (
            <div className="sidebar-establishment">
              <ProfileAvatar src={establishmentPhoto} name={selectedEstablishment.name} className="sidebar-establishment-photo" decorative />
              <span className="sidebar-establishment-copy">
                <strong>{selectedEstablishment.name}</strong>
                {selectedEstablishment.city ? <span>{selectedEstablishment.city}</span> : null}
              </span>
            </div>
          ) : null}
        </div>

        <nav
          id="sidebar-nav"
          className={`sidebar-nav ${mobileNavOpen ? 'open' : ''}`}
          aria-label={`Navigation ${areaLabel(area, candidateProfile, user?.role).toLowerCase()}`}
        >
          {nav.map((item) => {
            const active = pathname === item.href
              || pathname.startsWith(`${item.href}/`)
              || (area === 'candidate' && item.href === '/app/agenda' && pathname.startsWith('/app/missions/'));
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`sidebar-link ${active ? 'active' : ''}`}
                aria-current={active ? 'page' : undefined}
                onFocus={() => warmRoute(item.href)}
                onMouseEnter={() => warmRoute(item.href)}
                onClick={() => setMobileNavOpen(false)}
              >
                <span className="nav-main">
                  <span className="nav-icon" aria-hidden="true">
                    <Icon weight="duotone" size={22} />
                  </span>
                  <span className="nav-label-desktop">{item.label}</span>
                </span>
              </Link>
            );
          })}

          <div className="mobile-menu-account">
            <div className="mobile-menu-user">
              {accountAvatar}
              <span className="truncate">
                <strong>{accountName}</strong>
                <br />
                <span>{roleLabel(user?.role, candidateProfile)}</span>
              </span>
            </div>
            <div className="mobile-menu-actions">
              {userProfileHref ? (
                <Link
                  href={userProfileHref}
                  className="account-menu-item"
                  onFocus={() => warmRoute(userProfileHref)}
                  onMouseEnter={() => warmRoute(userProfileHref)}
                  onClick={() => setMobileNavOpen(false)}
                >
                  <span>{area === 'establishment' ? 'Information établissement' : 'Mon profil'}</span>
                  <ChevronRight className="menu-arrow" size={15} aria-hidden="true" />
                </Link>
              ) : null}
              <Link
                href={userAccountHref}
                className="account-menu-item"
                onFocus={() => warmRoute(userAccountHref)}
                onMouseEnter={() => warmRoute(userAccountHref)}
                onClick={() => setMobileNavOpen(false)}
              >
                <span>Paramètres du compte</span>
                <ChevronRight className="menu-arrow" size={15} aria-hidden="true" />
              </Link>
              {area !== 'admin' ? (
                <Link href={area === 'candidate' ? "/app/notifications" : "/establishment/notifications"} className="account-menu-item" onClick={() => setMobileNavOpen(false)}>
                  <span>Notifications</span>
                  <ChevronRight className="menu-arrow" size={15} aria-hidden="true" />
                </Link>
              ) : null}
              <button type="button" className="account-menu-item danger" onClick={onLogout}>
                <span>Déconnexion</span>
                <ChevronRight className="menu-arrow" size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        </nav>

        {area !== 'admin' ? (
          <div className="sidebar-quick-actions">
          {area === 'establishment' && canCreateMission && publicationCredits.available > 0 ? (
            <div className="publication-credit-menu-wrap" ref={creditsRef}>
              {creditsOpen ? (
                <div className="notification-menu publication-credit-menu" role="dialog" aria-label="Credits de publication disponibles">
                  <div className="notification-menu-head publication-credit-menu-head">
                    <div>
                      <strong>Credits publication</strong>
                      <span>{publicationCredits.available} credit{publicationCredits.available > 1 ? 's' : ''} disponible{publicationCredits.available > 1 ? 's' : ''}</span>
                    </div>
                    <Link
                      href="/establishment/missions/new"
                      className="notification-menu-link"
                      onFocus={() => warmRoute('/establishment/missions/new')}
                      onMouseEnter={() => warmRoute('/establishment/missions/new')}
                      onClick={() => setCreditsOpen(false)}
                    >
                      Publier
                    </Link>
                  </div>
                  <div className="publication-credit-menu-list">
                    <div className="publication-credit-menu-item">
                      <span>{publicationCredits.available > 1 ? 'Crédits restants' : 'Crédit restant'}</span>
                      <strong>{publicationCredits.available}</strong>
                    </div>
                  </div>
                  <div className="publication-credit-menu-footer">
                    <Link
                      href="/establishment/missions/new"
                      className="notification-action-link"
                      onClick={() => setCreditsOpen(false)}
                    >
                      Gerer les credits &rarr;
                    </Link>
                  </div>
                </div>
              ) : null}

              <button
                type="button"
                className={`notification-bell publication-credit-button ${creditsOpen ? 'open' : ''}`}
                aria-label={`${publicationCredits.available} credit${publicationCredits.available > 1 ? 's' : ''} de publication disponible${publicationCredits.available > 1 ? 's' : ''}`}
                aria-haspopup="dialog"
                aria-expanded={creditsOpen}
                onMouseDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  setAccountMenuOpen(false);
                  setNotificationsOpen(false);
                  setCreditsOpen((open) => !open);
                }}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" focusable="false">
                  <path d="M12 2v20" />
                  <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7H14.5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
                <span className="notification-dot publication-credit-dot">{publicationCredits.available > 9 ? '9+' : publicationCredits.available}</span>
              </button>
            </div>
          ) : null}

          <div className="notification-menu-wrap" ref={notificationsRef}>
            {notificationsOpen ? (
              <div className="notification-menu" role="dialog" aria-label="Notifications récentes">
                <div className="notification-menu-head">
                  <div>
                    <strong>Notifications</strong>
                    <span>{unreadNotifications > 0 ? `${unreadNotifications} non lue${unreadNotifications > 1 ? 's' : ''}` : 'Tout est lu'}</span>
                  </div>
                  <div className="notification-menu-actions">
                    {notifications.length > 0 ? (
                      <button
                        type="button"
                        className="notification-clear-all"
                        onClick={() => void deleteAllNotifications()}
                      >
                        Tout effacer
                      </button>
                    ) : null}
                <Link
                  href={area === 'candidate' ? "/app/notifications" : "/establishment/notifications"}
                  className="notification-menu-link"
                  onFocus={() => warmRoute(area === 'candidate' ? "/app/notifications" : "/establishment/notifications")}
                  onMouseEnter={() => warmRoute(area === 'candidate' ? "/app/notifications" : "/establishment/notifications")}
                  onClick={() => setNotificationsOpen(false)}
                >
                      Voir plus
                    </Link>
                  </div>
                </div>

                <div className="notification-menu-list">
                  {notificationsLoading ? (
                    <div className="notification-menu-empty">Chargement...</div>
                  ) : notificationsError ? (
                    <div className="notification-menu-empty error">{notificationsError}</div>
                  ) : notifications.length === 0 ? (
                    <div className="notification-menu-empty">Aucune notification.</div>
                  ) : (
                    notifications.slice(0, 5).map((notification) => {
                      const notificationLink = getNotificationLink(notification, area, user?.role);
                      return (
                        <div key={notification.id} className={`notification-menu-item ${notification.readAt ? '' : 'unread'}`}>
                          <div className="notification-menu-item-head">
                            <strong>{formatNotificationText(notification.title)}</strong>
                            <span className="notification-menu-item-meta">
                              <span>{formatDateTime(notification.createdAt)}</span>
                              <button
                                type="button"
                                className="notification-delete-button"
                                aria-label={`Supprimer la notification ${formatNotificationText(notification.title)}`}
                                onClick={() => void deleteNotification(notification.id)}
                              >
                                <Trash2 aria-hidden="true" />
                              </button>
                            </span>
                          </div>
                          <p>{getNotificationBody(notification, conversations, area)}</p>
                          {notificationLink ? (
                            <Link
                              href={notificationLink}
                              className="notification-action-link"
                              onClick={() => openNotification(notification)}
                            >
                              {getNotificationLinkLabel(notification, area)} &rarr;
                            </Link>
                          ) : null}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ) : null}

            <button
              type="button"
              className={`notification-bell ${notificationsOpen ? 'open' : ''}`}
              aria-label="Ouvrir les notifications"
              aria-haspopup="dialog"
              aria-expanded={notificationsOpen}
              onMouseDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                setAccountMenuOpen(false);
                setCreditsOpen(false);
                setNotificationsOpen((open) => !open);
                if (!notificationsOpen) openNotificationsMenu();
              }}
            >
              <Bell aria-hidden="true" />
              {unreadNotifications > 0 ? <span className="notification-dot">{unreadNotifications > 9 ? '9+' : unreadNotifications}</span> : null}
            </button>
          </div>
          </div>
        ) : null}

        <button
          type="button"
          className="mobile-menu-button"
          aria-label={mobileNavOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
          aria-expanded={mobileNavOpen}
          aria-controls="sidebar-nav"
          onClick={() => {
            setNotificationsOpen(false);
            setCreditsOpen(false);
            setMobileNavOpen((open) => !open);
          }}
        >
          <span />
          <span />
          <span />
          <span className="sr-only">Menu</span>
        </button>

        <div className="sidebar-footer" ref={accountMenuRef}>
          {accountMenuOpen ? (
            <div className="account-menu" role="menu">
              <div className="account-menu-head">
                {accountAvatar}
                <span className="truncate">
                  <strong>{accountName}</strong>
                  <br />
                  <span>{roleLabel(user?.role, candidateProfile)}</span>
                  {candidateName ? <span className="account-menu-email">{user?.email}</span> : null}
                </span>
              </div>
              <div className="account-menu-section">
                {userProfileHref ? (
                  <Link
                    href={userProfileHref}
                    className="account-menu-item"
                    role="menuitem"
                    onFocus={() => warmRoute(userProfileHref)}
                    onMouseEnter={() => warmRoute(userProfileHref)}
                    onClick={() => setAccountMenuOpen(false)}
                  >
                    <span>{area === 'establishment' ? 'Information établissement' : 'Mon profil'}</span>
                    <ChevronRight className="menu-arrow" size={15} aria-hidden="true" />
                  </Link>
                ) : null}
                <Link
                  href={userAccountHref}
                  className="account-menu-item"
                  role="menuitem"
                  onFocus={() => warmRoute(userAccountHref)}
                  onMouseEnter={() => warmRoute(userAccountHref)}
                  onClick={() => setAccountMenuOpen(false)}
                >
                  <span>Paramètres du compte</span>
                  <ChevronRight className="menu-arrow" size={15} aria-hidden="true" />
                </Link>
                <Link
                  href={userAccountHref}
                  className="account-menu-item"
                  role="menuitem"
                  onFocus={() => warmRoute(userAccountHref)}
                  onMouseEnter={() => warmRoute(userAccountHref)}
                  onClick={() => setAccountMenuOpen(false)}
                >
                  <span>Sécurité et mot de passe</span>
                  <ChevronRight className="menu-arrow" size={15} aria-hidden="true" />
                </Link>
              </div>
              <button type="button" className="account-menu-item danger" role="menuitem" onClick={onLogout}>
                <span>Déconnexion</span>
                <ChevronRight className="menu-arrow" size={15} aria-hidden="true" />
              </button>
            </div>
          ) : null}

          <button
            type="button"
            className={`user-chip ${accountMenuOpen ? 'open' : ''}`}
            aria-haspopup="menu"
            aria-expanded={accountMenuOpen}
            aria-label={area !== 'admin' ? `Menu du compte de ${accountName}` : undefined}
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              setNotificationsOpen(false);
              setCreditsOpen(false);
              setAccountMenuOpen((open) => !open);
            }}
          >
            {accountAvatar}
            <span className="truncate">
              <strong>{accountName}</strong>
              <br />
              <span>{roleLabel(user?.role, candidateProfile)}</span>
            </span>
            <ChevronDown className="user-chip-arrow" size={16} aria-hidden="true" />
          </button>
        </div>
      </aside>

      {area !== 'admin' ? (
        <nav className="mobile-bottom-nav" aria-label={`Navigation mobile ${areaLabel(area, candidateProfile, user?.role).toLowerCase()}`}>
          {nav.map((item) => {
            const active = pathname === item.href
              || pathname.startsWith(`${item.href}/`)
              || (area === 'candidate' && item.href === '/app/agenda' && pathname.startsWith('/app/missions/'));
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`mobile-bottom-link ${active ? 'active' : ''}`}
                aria-current={active ? 'page' : undefined}
                aria-label={item.label}
                onFocus={() => warmRoute(item.href)}
                onMouseEnter={() => warmRoute(item.href)}
              >
                <span className="nav-main">
                  <span className="nav-icon" aria-hidden="true">
                    <Icon weight="duotone" size={22} />
                  </span>
                  <span className="mobile-bottom-label">{item.mobileLabel}</span>
                </span>
              </Link>
            );
          })}
        </nav>
      ) : null}

      <main className="main workspace-design">
        {area === 'admin' ? (
          <header className="topbar">
            <div className="topbar-title">
              <strong>{areaLabel(area, candidateProfile, user?.role)}</strong>
              <div className="small">Plateforme Mely</div>
            </div>
          </header>
        ) : null}
        <div className="content">
          {user && !user.emailVerified && area !== 'admin' ? (
            <div className="verification-banner">
              <span className="banner-icon">⚠️</span>
              <span className="banner-text">
                Votre adresse email n&apos;est pas encore vérifiée.
              </span>
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={resendingEmail}
                className="banner-button"
              >
                {resendingEmail ? 'Envoi...' : "Renvoyer l'email de validation"}
              </button>
              {verificationMessage && (
                <span className="banner-status success">✓ {verificationMessage}</span>
              )}
              {verificationError && (
                <span className="banner-status error">✗ {verificationError}</span>
              )}
            </div>
          ) : null}
          {children}
        </div>
      </main>
    </div>
  );
}
