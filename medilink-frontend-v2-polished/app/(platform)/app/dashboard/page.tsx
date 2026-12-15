'use client';

import { ArrowUpRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api, primeApiCache, subscribeApiCache } from '@/lib/api';
import { agreementLabel, agreementNextStep, agreementTone, buildCalendarEventWeeks, buildWeekCarousel, candidateAmountLabel, conversationForApplication, dateKey, latestAgreement, missionDateValue, missionEndDateValue, weekDayLabels, weekRangeLabel } from '@/lib/candidate-workspace';
import { formatDate, formatDateTime } from '@/lib/format';
import { statusLabel } from '@/lib/labels';
import { getCandidateMissionPath } from '@/lib/mission-links';
import { confirmNotificationRead, normalizeNotifications, primeNotificationsCache } from '@/lib/notification-cache';
import { formatNotificationText } from '@/lib/notification-text';
import type { Application, CandidateDashboardData, Conversation, Document, Establishment, Notification, Profile } from '@/lib/types';
import { useAutoRefresh } from '@/lib/use-auto-refresh';
import { Alert, Badge, Button, Card, LinkButton, LoadingCard } from '@/components/ui';
import { userFacingError } from '@/lib/user-facing';
import { ProfileAvatar } from '@/components/ProfileAvatar';

function establishmentPhoto(establishment?: Establishment) {
  return establishment?.photos?.find((photo) => photo.isPrimary && photo.url)?.url
    || establishment?.photos?.find((photo) => photo.url)?.url
    || establishment?.logoUrl;
}

function applicationTone(status: Application['status']) {
  if (status === 'ACCEPTED') return 'success';
  if (status === 'REJECTED' || status === 'WITHDRAWN' || status === 'CANCELLED') return 'danger';
  if (status === 'VIEWED') return 'warning';
  return 'neutral';
}

function documentTone(status: Document['verificationStatus']) {
  if (status === 'APPROVED') return 'success';
  if (status === 'REJECTED' || status === 'EXPIRED') return 'danger';
  if (status === 'PENDING_VERIFICATION' || status === 'UPLOAD_PENDING') return 'warning';
  return 'neutral';
}

function formatMissionDate(application: Application) {
  const startDate = application.mission?.startDate;
  if (!startDate) return 'Date à confirmer';
  return formatDate(startDate);
}

function formatShortDate(value?: string | null) {
  if (!value) return 'Aucune date';
  try {
    return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short' }).format(new Date(value));
  } catch {
    return value;
  }
}

function dayNumber(value: Date) {
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric' }).format(value);
}

function messagePreview(body?: string | null) {
  if (!body) return 'Aucun message';
  return body.startsWith('__MEDILINK_WORKFLOW__') ? 'Mise à jour du suivi' : body;
}

function getNotificationLink(notification: Notification) {
  if (!notification.data) return null;
  const data = notification.data as Record<string, any>;
  if (data.conversationId) {
    return `/app/messages?id=${data.conversationId}`;
  }
  if (data.missionId) {
    return getCandidateMissionPath(data.missionId);
  }
  return null;
}

function getNotificationBody(notification: Notification, conversations: Conversation[]) {
  if (notification.type === 'NEW_MESSAGE' && notification.data) {
    const data = notification.data as Record<string, any>;
    const conv = conversations.find(c => c.id === data.conversationId);
    if (conv) {
      return `Vous avez reçu un nouveau message de ${conv.establishment?.name || 'l\'établissement'}.`;
    }
  }
  return formatNotificationText(notification.body);
}

function getNotificationLinkLabel(notification: Notification) {
  if (!notification.data) return '';
  const data = notification.data as Record<string, any>;
  if (data.conversationId) {
    return 'Voir la conversation';
  }
  if (data.missionId) {
    return 'Suivre la mission';
  }
  return '';
}

export default function CandidateDashboardPage() {
  const cachedDashboard = api.getSync<CandidateDashboardData>('/me/dashboard');
  const [profile, setProfile] = useState<Profile | null>(cachedDashboard?.profile || null);
  const [documents, setDocuments] = useState<Document[]>(cachedDashboard?.documents || []);
  const [applications, setApplications] = useState<Application[]>(cachedDashboard?.applications || []);
  const [conversations, setConversations] = useState<Conversation[]>(cachedDashboard?.conversations || []);
  const [notifications, setNotifications] = useState<Notification[]>(
    cachedDashboard?.notifications ? normalizeNotifications(cachedDashboard.notifications) : [],
  );
  const [loading, setLoading] = useState(!cachedDashboard);
  const [error, setError] = useState<string | null>(null);

  function applyDashboardData(data: CandidateDashboardData) {
    primeApiCache('/me/profile', data.profile);
    primeApiCache('/me/documents', data.documents);
    primeApiCache('/me/applications', data.applications);
    primeApiCache('/conversations', data.conversations);
    primeNotificationsCache(data.notifications);
    setProfile(data.profile);
    setDocuments(data.documents);
    setApplications(data.applications);
    setConversations(data.conversations);
    setNotifications(normalizeNotifications(data.notifications));
  }

  useEffect(() => {
    const unsubscribe = subscribeApiCache<CandidateDashboardData>('/me/dashboard', applyDashboardData);
    setError(null);
    api.get<CandidateDashboardData>('/me/dashboard')
      .then(applyDashboardData)
      .catch((caught) => {
        setError(userFacingError(caught, 'Impossible de charger votre tableau de bord.'));
      })
      .finally(() => setLoading(false));

    return unsubscribe;
  }, []);

  useAutoRefresh(async () => {
    try {
      applyDashboardData(await api.reload<CandidateDashboardData>('/me/dashboard'));
      setError(null);
    } catch (caught) {
      setError(userFacingError(caught, 'Impossible d’actualiser votre tableau de bord.'));
    }
  }, { enabled: !loading });

  async function retryDashboard() {
    setLoading(true);
    setError(null);
    try {
      applyDashboardData(await api.reload<CandidateDashboardData>('/me/dashboard'));
    } catch (caught) {
      setError(userFacingError(caught, 'Impossible de charger votre tableau de bord.'));
    } finally {
      setLoading(false);
    }
  }

  const dashboard = useMemo(() => {
    const sortedApplications = [...applications].sort((a, b) => {
      return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime();
    });
    const unreadNotifications = notifications.filter((n) => !n.readAt);
    const approvedDocuments = documents.filter((d) => d.verificationStatus === 'APPROVED');
    const pendingDocuments = documents.filter((d) => ['PENDING_VERIFICATION', 'UPLOAD_PENDING'].includes(d.verificationStatus));
    const blockedDocuments = documents.filter((d) => ['REJECTED', 'EXPIRED'].includes(d.verificationStatus));
    const missionRows = sortedApplications.map((application) => {
      const conversation = conversationForApplication(application, conversations);
      const agreement = latestAgreement(conversation);
      return {
        application,
        conversation,
        agreement,
        date: missionDateValue(application, agreement),
        endDate: missionEndDateValue(application, agreement),
      };
    });
    const nextAgendaItem = [...missionRows]
      .filter((row) => row.date)
      .sort((a, b) => new Date(a.date!).getTime() - new Date(b.date!).getTime())[0];
    const userId = profile?.userId;
    const receivedMessages = conversations.flatMap((conversation) => {
      return (conversation.messages || [])
        .filter((message) => !userId || message.senderUserId !== userId)
        .map((message) => ({ conversation, message }));
    });
    const latestReceivedMessages = [...receivedMessages]
      .sort((a, b) => new Date(b.message.createdAt).getTime() - new Date(a.message.createdAt).getTime())
      .slice(0, 3);
    const unreadReceivedMessages = receivedMessages.filter(({ message }) => !message.readAt).length;
    const sortedConversations = [...conversations]
      .sort((a, b) => {
        const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
        const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
        return bTime - aTime;
      })
      .slice(0, 3);
    const weekCarousel = buildWeekCarousel(new Date(), 8);
    const weekEventWeeks = buildCalendarEventWeeks(
      weekCarousel.map((week) => week.days),
      missionRows,
      {
        getKey: (row) => row.application.id,
        getStart: (row) => row.date,
        getEnd: (row) => row.endDate,
        maxLanes: 2,
      },
    );

    return {
      sortedApplications,
      unreadNotifications,
      approvedDocuments,
      pendingDocuments,
      blockedDocuments,
      missionRows,
      nextAgendaItem,
      latestReceivedMessages,
      unreadReceivedMessages,
      weekCarousel,
      weekEventWeeks,
      sortedConversations,
    };
  }, [applications, conversations, documents, notifications, profile?.userId]);

  if (loading) return <LoadingCard />;

  function openNotification(notification: Notification) {
    if (!notification.readAt) void confirmNotificationRead(notification.id);
  }

  const profileName = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || 'Votre profil';
  const completionScore = profile?.completionScore || 0;

  return (
    <>
      <header className="overview-header">
        <div className="overview-header-copy">
          <span className="overview-eyebrow">Votre espace médecin <span aria-hidden="true">/</span> Vue d’ensemble</span>
          <h1>{profile?.firstName ? <>Bonjour <em>{profile.firstName}.</em></> : 'Bienvenue dans votre espace.'}</h1>
          <p>Vos missions, vos échanges et votre dossier. Tout pour préparer la suite.</p>
          <div className="overview-header-actions">
            <LinkButton href="/app/search">Trouver une mission <ArrowUpRight size={16} aria-hidden="true" /></LinkButton>
            <Link className="overview-text-link" href="/app/missions">Suivre mes missions <span aria-hidden="true">→</span></Link>
          </div>
        </div>
        <Link className="overview-identity overview-identity-person" href="/app/profile">
          <ProfileAvatar src={profile?.avatarUrl} name={profileName} className="overview-profile-photo" decorative />
          <div className="overview-identity-copy">
            <span className="overview-eyebrow">Mon profil</span>
            <strong>{profileName}</strong>
            {profile?.specialty || profile?.city ? <span>{[profile?.specialty, profile?.city].filter(Boolean).join(' · ')}</span> : null}
            <span className="overview-profile-progress">Profil complété à {completionScore} % <ArrowUpRight size={16} aria-hidden="true" /></span>
          </div>
        </Link>
      </header>
      {error ? (
        <Alert type="error">
          {error}{' '}
          <Button type="button" variant="light" onClick={() => void retryDashboard()}>
            Réessayer
          </Button>
        </Alert>
      ) : null}

      <div className="candidate-dashboard overview-dashboard">
        <Card className="dashboard-week-card">
          <div className="dashboard-section-head">
            <div>
              <span>Agenda</span>
              <h2>Semaine à venir</h2>
            </div>
            <LinkButton variant="light" href="/app/agenda">Agenda complet</LinkButton>
          </div>
          <div className="dashboard-week-summary">
            {dashboard.nextAgendaItem ? (
              <div className="dashboard-next-event compact">
                <div className="dashboard-date-tile">
                  <strong>{formatShortDate(dashboard.nextAgendaItem.date)}</strong>
                  <span>{dashboard.nextAgendaItem.application.mission?.startTime || 'Horaire à confirmer'}</span>
                </div>
                <div className="overview-next-identity">
                  <ProfileAvatar
                    src={establishmentPhoto(dashboard.nextAgendaItem.application.mission?.establishment)}
                    name={dashboard.nextAgendaItem.application.mission?.establishment?.name || 'Établissement'}
                    className="overview-row-photo overview-establishment-photo"
                    decorative
                  />
                  <div>
                    <span>Prochaine échéance</span>
                    <strong>{dashboard.nextAgendaItem.application.mission?.title || 'Mission'}</strong>
                    <p>{dashboard.nextAgendaItem.application.mission?.establishment?.name || dashboard.nextAgendaItem.application.mission?.city || 'Lieu à confirmer'}</p>
                  </div>
                </div>
                <LinkButton
                  variant="light"
                  href={dashboard.nextAgendaItem.application.missionId ? `/app/missions/${dashboard.nextAgendaItem.application.missionId}` : '/app/agenda'}
                >
                  Voir
                </LinkButton>
              </div>
            ) : (
              <div className="dashboard-empty compact dashboard-week-empty">
                <strong>Aucune date planifiée</strong>
                <p>Vos missions datées apparaîtront dans le calendrier.</p>
              </div>
            )}
          </div>
          <div className="week-carousel" aria-label="Semaines à venir">
            {dashboard.weekCarousel.map((week, weekIndex) => (
              <div key={week.key} className="week-panel">
                <div className="week-panel-head">
                  <strong>{weekIndex === 0 ? 'Cette semaine' : weekRangeLabel(week.start)}</strong>
                  <span>{weekIndex === 0 ? weekRangeLabel(week.start) : `${weekIndex + 1}e semaine`}</span>
                </div>
                <div className="week-grid">
                  {week.days.map((day, index) => {
                    const today = dateKey(day) === dateKey(new Date());
                    return (
                      <div key={dateKey(day)} className={`week-day ${today ? 'today' : ''}`}>
                        <div className="week-day-head">
                          <span>{weekDayLabels[index]}</span>
                          <strong>{dayNumber(day)}</strong>
                        </div>
                        <div className="week-day-body" />
                      </div>
                    );
                  })}
                  <div className="week-event-layer">
                    {dashboard.weekEventWeeks[weekIndex].segments.map((segment) => (
                      <div
                        key={`${segment.key}-${segment.startIndex}-${segment.endIndex}`}
                        className={`week-span-event is-${agreementTone(segment.item.agreement?.status)} ${segment.isStart ? 'starts' : 'continues'} ${segment.isEnd ? 'ends' : 'continues'}`}
                        style={{
                          gridColumn: `${segment.startIndex + 1} / ${segment.endIndex + 2}`,
                          gridRow: segment.lane + 1,
                        }}
                      >
                        <strong>{segment.item.application.mission?.title || 'Mission'}</strong>
                        <span>{segment.item.application.mission?.startTime || agreementLabel(segment.item.agreement?.status)}</span>
                      </div>
                    ))}
                    {dashboard.weekEventWeeks[weekIndex].hiddenCount > 0 ? (
                      <span className="week-span-more">+{dashboard.weekEventWeeks[weekIndex].hiddenCount}</span>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <section className="dashboard-command-grid">
          <Card className="dashboard-focus-card dashboard-notifications">
            <div className="dashboard-section-head">
              <div>
                <span>Notifications</span>
                <h2>Alertes récentes</h2>
              </div>
              <LinkButton variant="light" href="/app/notifications">Tout voir</LinkButton>
            </div>
            <div className="dashboard-message-summary">
              <div>
                <span>Non lues</span>
                <strong>{dashboard.unreadNotifications.length}</strong>
              </div>
              <div>
                <span>Total</span>
                <strong>{notifications.length}</strong>
              </div>
            </div>
            {notifications.length > 0 ? (
              <div className="dashboard-notification-list">
                {notifications.slice(0, 10).map((notification) => {
                  const notificationLink = getNotificationLink(notification);
                  return (
                    <div key={notification.id} className="dashboard-notification">
                      <div className="actions">
                        <Badge tone={notification.readAt ? 'neutral' : 'warning'}>{notification.readAt ? 'Lue' : 'Non lue'}</Badge>
                        <span className="small">{formatDateTime(notification.createdAt)}</span>
                      </div>
                      <strong>{formatNotificationText(notification.title)}</strong>
                      <p>{getNotificationBody(notification, conversations)}</p>
                      {notificationLink ? (
                        <Link
                          href={notificationLink}
                          className="notification-action-link"
                          onClick={() => openNotification(notification)}
                        >
                          {getNotificationLinkLabel(notification)} &rarr;
                        </Link>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="dashboard-empty compact">
                <strong>Aucune notification</strong>
                <p>Les réponses, messages et alertes de dossier apparaîtront ici.</p>
              </div>
            )}
          </Card>

          <Card className="dashboard-focus-card">
            <div className="dashboard-section-head">
              <div>
                <span>Messages</span>
                <h2>Messages reçus</h2>
              </div>
              <LinkButton variant="light" href="/app/messages">Ouvrir</LinkButton>
            </div>
            {dashboard.sortedConversations.length > 0 ? (
              <div className="dashboard-mini-list dashboard-message-list">
                {dashboard.sortedConversations.map((conversation) => {
                  const lastMessage = conversation.messages?.[0];
                  const userId = profile?.userId;
                  const unreadCount = (conversation.messages || [])
                    .filter((msg) => !userId || msg.senderUserId !== userId)
                    .filter((msg) => !msg.readAt).length;
                  const isMine = lastMessage?.senderUserId === userId;
                  return (
                    <Link
                      key={conversation.id}
                      href={`/app/messages?id=${conversation.id}`}
                      className="dashboard-message-link overview-message-link"
                    >
                      <ProfileAvatar
                        src={establishmentPhoto(conversation.establishment)}
                        name={conversation.establishment?.name || 'Établissement'}
                        className="overview-row-photo overview-establishment-photo"
                        decorative
                      />
                      <div className="dashboard-message-link-main">
                        <strong>{conversation.establishment?.name || conversation.mission?.title || 'Conversation'}</strong>
                        <span>
                          {isMine ? 'Vous : ' : ''}
                          {messagePreview(lastMessage?.body)}
                        </span>
                      </div>
                      <div className="dashboard-message-link-meta">
                        {unreadCount > 0 ? (
                          <Badge tone="warning">Non lu</Badge>
                        ) : null}
                        <span className="small">{formatDateTime(conversation.lastMessageAt)}</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="dashboard-empty compact">
                <strong>Aucun message reçu</strong>
                <p>Les réponses des établissements apparaîtront ici.</p>
              </div>
            )}
          </Card>

        </section>

        <Card className="dashboard-panel dashboard-missions-panel">
          <div className="dashboard-section-head">
            <div>
              <span>Vos remplacements</span>
              <h2>Suivi des missions</h2>
            </div>
            <LinkButton variant="light" href="/app/missions">Tout voir</LinkButton>
          </div>
          {dashboard.missionRows.length > 0 ? (
            <div className="dashboard-list dashboard-mission-list">
              {dashboard.missionRows.map(({ application, agreement }) => (
                <div key={application.id} className="dashboard-list-item">
                  <div className="overview-mission-identity">
                    <ProfileAvatar
                      src={establishmentPhoto(application.mission?.establishment)}
                      name={application.mission?.establishment?.name || 'Établissement'}
                      className="overview-row-photo overview-establishment-photo"
                      decorative
                    />
                    <div>
                      <strong>{application.mission?.title || 'Mission'}</strong>
                      <span>{agreement ? agreementNextStep(agreement.status) : application.mission?.establishment?.name || application.mission?.city || 'Établissement à confirmer'}</span>
                    </div>
                  </div>
                  <div className="dashboard-list-meta">
                    <Badge tone={agreement ? agreementTone(agreement.status) : applicationTone(application.status)}>
                      {agreement ? agreementLabel(agreement.status) : statusLabel(application.status)}
                    </Badge>
                    <span className="small">{formatMissionDate(application)}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="dashboard-empty">
              <strong>Aucune candidature envoyée</strong>
              <p>Explorez les missions ouvertes et gardez votre dossier prêt pour candidater vite.</p>
              <LinkButton variant="secondary" href="/app/search">Voir les missions</LinkButton>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
