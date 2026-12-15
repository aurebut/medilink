'use client';

import { useEffect, useMemo, useState } from 'react';
import { api, clearApiCache, getApiCacheValue, getApiUrl, isMockStorageUrl, openDocumentPreviewWindow, showDocumentInPreview, subscribeApiCache } from '@/lib/api';
import { agreementLabel, agreementNextStep, latestAgreement } from '@/lib/candidate-workspace';
import { formatCompensation, formatDate } from '@/lib/format';
import { documentTypeLabel, medicalStatusLabel, missionTypeLabel, requiredLevelLabels, statusLabel } from '@/lib/labels';
import { getEstablishmentConversationPath } from '@/lib/mission-links';
import type { Application, Conversation, Document, Mission, MissionAgreement, CandidateProfileForApplication } from '@/lib/types';
import { useAutoRefresh } from '@/lib/use-auto-refresh';
import { useWorkspaceNotes } from '@/lib/use-workspace-notes';
import { useEstablishments } from '@/components/EstablishmentSelector';
import { EstablishmentCapabilityGate } from '@/components/EstablishmentCapability';
import { getDepartmentLabel, getEquipmentLabel, getPatientTypeLabel, getSecretaryTypeLabel, getSectorLabel, getSoftwareLabel } from '@/lib/profile-options';
import { Alert, Badge, Card, LinkButton, LoadingCard, PageHeader, Select, Textarea, Button, Input, type BadgeTone } from '@/components/ui';
import { errorMessage } from '@/lib/user-facing';
import { ReplacementDossier } from '@/components/ReplacementDossier';
import { MissionActivityReports } from '@/components/MissionActivityReports';

type MissionMoment = 'upcoming' | 'today' | 'active' | 'done';
type MissionStep = {
  key: string;
  label: string;
  helper: string;
  status: string;
  dateLabel?: string;
  active: boolean;
  done: boolean;
};

type MissionRow = {
  application: Application;
  conversation: Conversation | null;
  agreement: MissionAgreement | null;
  startDate?: string | null;
};

type MissionSection = 'pilotage' | 'reports' | 'brief' | 'candidat' | 'documents' | 'payment';

const missionSections: Array<{ id: MissionSection; label: string }> = [
  { id: 'pilotage', label: 'Pilotage' },
  { id: 'reports', label: 'Rapports d’activité' },
  { id: 'brief', label: 'Brief & notes' },
  { id: 'candidat', label: 'Candidat & contact' },
  { id: 'documents', label: 'Dossier du remplacement' },
  { id: 'payment', label: 'Paiement & justificatifs' },
];

function candidateName(application: Application) {
  const profile = application.candidate?.profile;
  const name = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ');
  return name || application.candidate?.email || 'Candidat assigné';
}

function missionDate(mission?: Mission, kind: 'start' | 'end' = 'start') {
  if (!mission) return null;
  const dateValue = kind === 'end' ? mission.endDate || mission.startDate : mission.startDate;
  const timeValue = kind === 'end' ? mission.endTime || '23:59' : mission.startTime || '00:00';
  const day = dateValue?.slice(0, 10);
  if (!day) return null;
  return new Date(`${day}T${timeValue}`);
}

function missionMoment(mission?: Mission): MissionMoment {
  const now = new Date();
  const start = missionDate(mission, 'start');
  const end = missionDate(mission, 'end');
  if (!start || !end) return 'upcoming';

  const sameDay = start.toDateString() === now.toDateString();
  if (now < start) return sameDay ? 'today' : 'upcoming';
  if (now <= end) return 'active';
  return 'done';
}

function momentLabel(moment: MissionMoment) {
  const labels: Record<MissionMoment, string> = {
    upcoming: 'A venir',
    today: "Aujourd'hui",
    active: 'En cours',
    done: 'Terminée',
  };
  return labels[moment];
}

function momentTone(moment: MissionMoment): BadgeTone {
  if (moment === 'active') return 'success';
  if (moment === 'today') return 'warning';
  if (moment === 'done') return 'neutral';
  return 'neutral';
}

function nextTiming(application: Application) {
  const mission = application.mission;
  const start = missionDate(mission, 'start');
  const end = missionDate(mission, 'end');
  const now = new Date();
  if (!start || !end) return 'Date à confirmer';

  const diffStart = start.getTime() - now.getTime();
  if (now > end) return `Mission terminée le ${formatDate(mission?.endDate || mission?.startDate)}`;
  if (diffStart > 0) {
    const days = Math.ceil(diffStart / 86400000);
    if (days <= 1) return 'Démarre dans moins de 24 h';
    return `Démarre dans ${days} jours`;
  }

  const diffEnd = end.getTime() - now.getTime();
  const remainingDays = Math.ceil(diffEnd / 86400000);
  return remainingDays <= 1 ? 'Dernière journée en cours' : `${remainingDays} jours restants`;
}

function missionSchedule(mission?: Mission) {
  if (!mission) return 'Planning à confirmer';
  const dates = mission.endDate && mission.endDate !== mission.startDate
    ? `${formatDate(mission.startDate)} - ${formatDate(mission.endDate)}`
    : formatDate(mission.startDate);
  const hours = [mission.startTime, mission.endTime].filter(Boolean).join(' - ');
  return hours ? `${dates} - ${hours}` : dates;
}

function readableList(values?: string[] | null, mapper?: (val: string) => string) {
  if (!values?.length) return null;
  return mapper ? values.map(mapper).join(', ') : values.join(', ');
}

function missionStart(application: Application, agreement?: MissionAgreement | null) {
  return agreement?.startDate || application.mission?.startDate || null;
}

function missionEnd(application: Application, agreement?: MissionAgreement | null) {
  return agreement?.endDate || application.mission?.endDate || null;
}

function startDateTime(application: Application, agreement?: MissionAgreement | null) {
  const mission = application.mission;
  const date = missionStart(application, agreement);
  const time = agreement?.startTime || mission?.startTime || '00:00';
  const day = date?.slice(0, 10);
  return day ? new Date(`${day}T${time}`) : null;
}

function endDateTime(application: Application, agreement?: MissionAgreement | null) {
  const mission = application.mission;
  const date = missionEnd(application, agreement);
  const time = agreement?.endTime || mission?.endTime || '23:59';
  const day = date?.slice(0, 10);
  return day ? new Date(`${day}T${time}`) : null;
}

function missionDateRange(application: Application, agreement?: MissionAgreement | null) {
  const start = missionStart(application, agreement);
  const end = missionEnd(application, agreement);
  if (!start) {
    return { primary: 'A confirmer', secondary: 'Fin à confirmer' };
  }

  return {
    primary: formatDate(start),
    secondary: end ? `Fin ${formatDate(end)}` : 'Fin à confirmer',
  };
}

function missionProgress(application: Application, agreement?: MissionAgreement | null): MissionStep[] {
  const status = agreement?.status;
  const start = startDateTime(application, agreement);
  const end = endDateTime(application, agreement);
  const now = new Date();
  const confirmed = application.status === 'ACCEPTED' || Boolean(agreement);
  const active = Boolean(start && end && now >= start && now <= end);
  const scheduleStarted = Boolean(start && now >= start);
  const scheduleEnded = Boolean(end && now > end);
  const completed = Boolean(status === 'COMPLETED' || status === 'PAYMENT_RELEASED' || agreement?.completedAt);
  const paymentReleased = Boolean(status === 'PAYMENT_RELEASED' || agreement?.payment?.releasedAt);
  const paymentSecured = Boolean(status === 'FUNDS_SECURED' || status === 'COMPLETED' || paymentReleased || agreement?.payment?.securedAt);
  const isRetrocession =
    agreement?.compensationMode === 'RETROCESSION'
    || application.mission?.compensationMode === 'RETROCESSION';
  const startDate = missionStart(application, agreement);
  const endDate = missionEnd(application, agreement);
  const startLabel = startDate ? formatDate(startDate) : 'Date à confirmer';
  const endLabel = endDate ? formatDate(endDate) : 'Date à confirmer';

  return [
    { key: 'confirmed', label: 'Mission confirmée', helper: 'La mission est validée avec le candidat.', status: confirmed ? 'Validée' : 'À confirmer', active: confirmed && !scheduleStarted, done: confirmed },
    { key: 'started', label: 'Début de mission', helper: scheduleStarted ? 'La mission a démarré selon le planning confirmé.' : 'Cette étape se validera au début de la mission.', status: scheduleStarted ? 'Démarrée' : 'À venir', dateLabel: startLabel, active: confirmed && !scheduleStarted, done: scheduleStarted },
    { key: 'ended', label: 'Fin de mission', helper: scheduleEnded ? 'La date de fin de mission est passée.' : 'Cette étape se validera à la date de fin de mission.', status: scheduleEnded ? 'Terminée' : 'À venir', dateLabel: endLabel, active: active, done: scheduleEnded },
    { key: 'documents', label: 'Documents de mission', helper: 'Le candidat doit déposer les fichiers générés pendant la mission.', status: scheduleEnded ? 'À finaliser' : scheduleStarted ? 'À préparer' : 'À venir', active: scheduleEnded && !completed, done: completed },
    { key: 'completed', label: 'Validation de mission', helper: completed ? 'La mission a été validée.' : scheduleEnded ? 'La mission est terminée, en attente de validation.' : 'Cette étape suivra la fin de mission et les documents.', status: completed ? 'Validée' : scheduleEnded ? 'À valider' : 'À venir', active: scheduleEnded && !completed, done: completed },
    {
      key: 'payment',
      label: isRetrocession ? 'Rétrocession' : 'Règlement',
      helper: isRetrocession
        ? paymentReleased
          ? 'La rétrocession déclarée a été validée.'
          : paymentSecured
            ? 'La mission est confirmée. Le règlement reste à suivre entre les parties.'
            : 'Les conditions de rétrocession restent à confirmer.'
        : paymentReleased
          ? 'Le paiement du candidat est libéré.'
          : paymentSecured
            ? 'Paiement sécurisé, libération après validation.'
            : 'Paiement en attente de confirmation.',
      status: isRetrocession
        ? paymentReleased
          ? 'Validée'
          : paymentSecured
            ? 'Mission confirmée'
            : 'À confirmer'
        : paymentReleased
          ? 'Libéré'
          : paymentSecured
            ? 'Sécurisé'
            : 'En attente',
      active: completed && !paymentReleased,
      done: paymentReleased,
    },
  ];
}

export default function EstablishmentCurrentMissionsPage() {
  const { primary, loading } = useEstablishments();
  const [applications, setApplications] = useState<Application[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [missionsLoading, setMissionsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const {
    notes,
    error: notesError,
    savingKey: savingNoteKey,
    save: saveMissionNote,
  } = useWorkspaceNotes({
    establishmentId: primary?.id,
    prefix: 'mission:',
    enabled: Boolean(primary),
  });

  const [selectedApplicationId, setSelectedApplicationId] = useState<string | null>(null);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [candidateProfile, setCandidateProfile] = useState<CandidateProfileForApplication | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [activeSection, setActiveSection] = useState<MissionSection>('pilotage');
  useEffect(() => {
    const section = new URLSearchParams(window.location.search).get('section');
    if (missionSections.some(item => item.id === section)) setActiveSection(section as MissionSection);
  }, []);

  function selectSection(section: MissionSection) {
    setActiveSection(section);
    const url = new URL(window.location.href);
    url.searchParams.set('section', section);
    window.history.replaceState(null, '', url);
  }

  useEffect(() => {
    if (!primary) {
      setApplications([]);
      setConversations([]);
      setMissionsLoading(false);
      return;
    }

    const applicationsPath = `/establishment/applications?establishmentId=${primary.id}`;
    const cachedApplications = api.getSync<Application[]>(applicationsPath);
    const cachedConversations = api.getSync<Conversation[]>('/conversations');
    if (cachedApplications && cachedConversations) {
      setApplications(cachedApplications);
      setConversations(cachedConversations);
      setMissionsLoading(false);
    } else {
      setMissionsLoading(true);
    }
    setError(null);
    const unsubscribeApplications = subscribeApiCache<Application[]>(applicationsPath, setApplications);
    const unsubscribeConversations = subscribeApiCache<Conversation[]>('/conversations', setConversations);
    Promise.all([
      api.get<Application[]>(applicationsPath),
      api.get<Conversation[]>('/conversations'),
    ])
      .then(([nextApplications, nextConversations]) => {
        setApplications(nextApplications);
        setConversations(nextConversations);
      })
      .catch((e: Error) => setError(errorMessage(e)))
      .finally(() => setMissionsLoading(false));

    return () => {
      unsubscribeApplications();
      unsubscribeConversations();
    };
  }, [primary]);

  useAutoRefresh(async () => {
    if (!primary) return;
    const applicationsPath = `/establishment/applications?establishmentId=${primary.id}`;
    const [nextApplications, nextConversations] = await Promise.all([
      api.reload<Application[]>(applicationsPath),
      api.reload<Conversation[]>('/conversations'),
    ]);
    setApplications(nextApplications);
    setConversations(nextConversations);
  }, { enabled: Boolean(primary) && !missionsLoading });

  const currentApplications = useMemo(() => {
    return applications
      .filter((application) => application.status === 'ACCEPTED' && application.mission?.status !== 'ARCHIVED')
      .sort((a, b) => {
        const aDate = missionDate(a.mission, 'start')?.getTime() || 0;
        const bDate = missionDate(b.mission, 'start')?.getTime() || 0;
        return aDate - bDate;
      });
  }, [applications]);



  // Set default selected application id
  useEffect(() => {
    if (currentApplications.length > 0 && !selectedApplicationId) {
      setSelectedApplicationId(currentApplications[0].id);
    }
  }, [currentApplications, selectedApplicationId]);

  // Fetch candidate profile and full conversation dynamically on select
  useEffect(() => {
    if (!selectedApplicationId) {
      setSelectedConversation(null);
      setCandidateProfile(null);
      return;
    }

    const app = currentApplications.find(a => a.id === selectedApplicationId);
    if (!app) return;

    const profilePath = `/establishment/applications/${selectedApplicationId}/candidate-profile`;
    const promises: Promise<unknown>[] = [];
    const cachedProfile = getApiCacheValue<CandidateProfileForApplication>(profilePath);
    if (cachedProfile) {
      void cachedProfile.then(setCandidateProfile);
    }
    promises.push(api.get<CandidateProfileForApplication>(profilePath));

    const convId = app.conversation?.id;
    if (convId) {
      const conversationPath = `/conversations/${convId}`;
      const cachedConversation = getApiCacheValue<Conversation>(conversationPath);
      if (cachedConversation) {
        void cachedConversation.then(setSelectedConversation);
      }
      promises.push(api.get<Conversation>(conversationPath));
    } else {
      setSelectedConversation(null);
    }

    setLoadingDetails(!cachedProfile && !(convId && getApiCacheValue<Conversation>(`/conversations/${convId}`)));
    Promise.all(promises)
      .then((results) => {
        const profileRes = results[0] as CandidateProfileForApplication | undefined;
        const convRes = results[1] as Conversation | undefined;
        setCandidateProfile(profileRes ?? null);
        if (convRes) {
          setSelectedConversation(convRes);
        }
      })
      .catch((e: Error) => setError(errorMessage(e)))
      .finally(() => setLoadingDetails(false));
  }, [selectedApplicationId, currentApplications]);

  function updateLocalMission(missionId: string, updatedFields: Partial<Mission>) {
    setApplications((current) =>
      current.map((app) => {
        if (app.missionId === missionId && app.mission) {
          return {
            ...app,
            mission: {
              ...app.mission,
              ...updatedFields,
            },
          };
        }
        return app;
      })
    );

    setCandidateProfile((current) => {
      if (current && current.mission.id === missionId) {
        return {
          ...current,
          mission: {
            ...current.mission,
            ...updatedFields,
          },
        };
      }
      return current;
    });
  }

  const selectedRow: MissionRow | null = useMemo(() => {
    if (!selectedApplicationId) return null;
    const app = currentApplications.find(a => a.id === selectedApplicationId);
    if (!app) return null;

    const conv = selectedConversation || app.conversation || null;
    const agreement = latestAgreement(conv);

    return {
      application: app,
      conversation: conv,
      agreement,
      startDate: agreement?.startDate || app.mission?.startDate || null,
    };
  }, [selectedApplicationId, currentApplications, selectedConversation]);

  if (loading || missionsLoading) return <LoadingCard label="Chargement des missions en cours..." />;

  return (
    <>
      <PageHeader
        title={<>Missions <em>en cours</em></>}
        description="Suivez les missions pourvues, le candidat assigné et les détails opérationnels à garder sous la main."
      />

      {error ? <Alert type="error">{error}</Alert> : null}
      {notesError ? <Alert type="error">{notesError}</Alert> : null}

      {!primary ? (
        <Card className="card-highlight">
          <h2>Aucun établissement rattaché</h2>
          <p>Créez votre fiche établissement pour publier des missions puis suivre les missions confirmées ici.</p>
          <EstablishmentCapabilityGate capability="create_establishment">
            <LinkButton href="/establishment/onboarding">Créer mon établissement</LinkButton>
          </EstablishmentCapabilityGate>
        </Card>
      ) : currentApplications.length === 0 ? (
        <Card className="card-highlight current-missions-empty">
          <h2>Aucune mission en cours</h2>
          <p>Les missions apparaissent ici dès qu'une candidature est acceptée. Vous pourrez ensuite suivre le planning, contacter le candidat et ajouter vos notes terrain.</p>
          <div className="actions">
            <LinkButton href="/establishment/missions?tab=applications">Traiter les candidatures</LinkButton>
            <EstablishmentCapabilityGate capability="create_mission">
              <LinkButton variant="light" href="/establishment/missions/new">Créer une mission</LinkButton>
            </EstablishmentCapabilityGate>
          </div>
        </Card>
      ) : (
        <>
          <div className="grid-main">
            {/* Sidebar with active missions list */}
            <Card className="current-mission-selector-card">
              <h3 className="current-mission-desktop-title" style={{ margin: '0 0 12px 0', fontSize: 16, color: 'var(--heading)' }}>Missions ({currentApplications.length})</h3>
              <div className="current-mission-mobile-select">
                <div className="current-mission-picker-head">
                  <div>
                    <h3>Missions</h3>
                    <p>{currentApplications.length} mission{currentApplications.length > 1 ? 's' : ''} confirmée{currentApplications.length > 1 ? 's' : ''}</p>
                  </div>
                  {selectedRow ? (
                    <Badge tone={momentTone(missionMoment(selectedRow.application.mission))}>
                      {momentLabel(missionMoment(selectedRow.application.mission))}
                    </Badge>
                  ) : null}
                </div>

                {currentApplications.length > 1 ? (
                  <label className="field">
                    <span className="label">Choisir une mission</span>
                    <Select
                      value={selectedApplicationId || ''}
                      onChange={(event) => setSelectedApplicationId(event.target.value)}
                      aria-label="Choisir la mission à consulter"
                    >
                      {currentApplications.map((app) => (
                        <option key={app.id} value={app.id}>
                          {[app.mission?.title || 'Mission', candidateName(app), formatDate(app.mission?.startDate)].filter(Boolean).join(' - ')}
                        </option>
                      ))}
                    </Select>
                  </label>
                ) : null}

                {selectedRow ? (
                  <div className="current-mission-picker-summary">
                    <strong>{selectedRow.application.mission?.title || 'Mission'}</strong>
                    <span>{candidateName(selectedRow.application)}</span>
                    <small>{nextTiming(selectedRow.application)}</small>
                  </div>
                ) : null}
              </div>
              <div className="current-mission-desktop-list" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {currentApplications.map((app) => {
                  const isSelected = app.id === selectedApplicationId;
                  const moment = missionMoment(app.mission);
                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => setSelectedApplicationId(app.id)}
                      style={{
                        display: 'grid',
                        gap: 6,
                        padding: 12,
                        borderRadius: 10,
                        border: '1px solid',
                        borderColor: isSelected ? 'var(--navy)' : 'var(--line)',
                        background: isSelected ? 'rgba(20, 39, 74, 0.04)' : '#fff',
                        textAlign: 'left',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        boxShadow: isSelected ? '0 4px 12px rgba(20, 39, 74, 0.06)' : 'none',
                        width: '100%',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, width: '100%' }}>
                        <strong style={{ fontSize: 14, color: isSelected ? 'var(--navy)' : 'var(--heading)', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '140px' }}>
                          {candidateName(app)}
                        </strong>
                        <Badge tone={momentTone(moment)}>{momentLabel(moment)}</Badge>
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--heading)', opacity: 0.9, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {app.mission?.title}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                        {nextTiming(app)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </Card>

            {/* Selected Mission Detail Sub-tabs and Control Panel */}
            <div>
              {selectedRow ? (
                <>
                  <div className="candidate-page-tabs billing-tabs" role="tablist" aria-label="Sections de la mission sélectionnée" style={{ marginBottom: 16 }}>
                    {missionSections.map((section) => (
                      <button
                        key={section.id}
                        type="button"
                        className={activeSection === section.id ? 'active' : ''}
                        onClick={() => selectSection(section.id)}
                        role="tab"
                        aria-selected={activeSection === section.id}
                      >
                        {section.label}
                      </button>
                    ))}
                  </div>

                  {loadingDetails ? (
                    <LoadingCard label="Chargement des détails de la mission..." />
                  ) : activeSection === 'reports' ? (
                    <MissionActivityReports
                      key={selectedRow.application.id}
                      missionTitle={selectedRow.application.mission?.title || 'Mission confirmée'}
                      onOpenDocuments={() => selectSection('documents')}
                    />
                  ) : (
                    <div className="candidate-current-layout">
                      <MissionControlPanel
                        row={selectedRow}
                        activeSection={activeSection}
                        note={notes[selectedRow.application.mission?.id || ''] || ''}
                        noteSaving={savingNoteKey === selectedRow.application.mission?.id}
                        saveNote={saveMissionNote}
                        candidateProfile={candidateProfile}
                        profileLoading={loadingDetails}
                        setError={setError}
                        updateLocalMission={updateLocalMission}
                      />
                    </div>
                  )}
                </>
              ) : null}
            </div>
          </div>
        </>
      )}
    </>
  );
}

function MissionCommandStrip({ row }: { row: MissionRow }) {
  const mission = row.application.mission;
  const dates = missionDateRange(row.application, row.agreement);
  const profile = row.application.candidate?.profile;
  const candidateFullName = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || row.application.candidate?.email || 'Candidat';

  return (
    <section className="candidate-command-strip" aria-label="Mission prioritaire">
      <div className="candidate-command-main">
        <span>Candidat assigné</span>
        <h2>{candidateFullName}</h2>
        <p>{mission?.title || 'Mission'} · {mission?.city || 'Lieu à confirmer'}</p>
      </div>
      <div className="candidate-command-stat">
        <span>Dates de mission</span>
        <strong>{dates.primary}</strong>
        <small>{dates.secondary}</small>
      </div>
      <div className="candidate-command-stat">
        <span>Statut contractuel</span>
        <strong>{row.agreement ? agreementLabel(row.agreement.status) : statusLabel(row.application.status)}</strong>
        <small>{agreementNextStep(row.agreement?.status)}</small>
      </div>
      <div className="candidate-command-actions">
        {row.application.conversation ? (
          <LinkButton href={getEstablishmentConversationPath(row.application.conversation.id)} variant="secondary">
            <span className="command-action-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false">
                <path d="M4 6.8C4 5.8 4.8 5 5.8 5h12.4c1 0 1.8.8 1.8 1.8v7.4c0 1-.8 1.8-1.8 1.8H9l-4.2 3v-3.2c-.5-.3-.8-.9-.8-1.6V6.8Z" />
              </svg>
            </span>
            Message
          </LinkButton>
        ) : null}
        <LinkButton href={`/establishment/candidates/${row.application.id}`} variant="light">
          <span className="command-action-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" focusable="false">
              <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />
              <path d="M5 20a7 7 0 0 1 14 0" />
            </svg>
          </span>
          Profil
        </LinkButton>
      </div>
    </section>
  );
}

function MissionControlPanel({
  row,
  activeSection,
  note,
  noteSaving,
  saveNote,
  candidateProfile,
  profileLoading,
  setError,
  updateLocalMission,
}: {
  row: MissionRow;
  activeSection: MissionSection;
  note: string;
  noteSaving: boolean;
  saveNote: (missionId: string, value: string) => Promise<boolean>;
  candidateProfile: CandidateProfileForApplication | null;
  profileLoading: boolean;
  setError: (err: string | null) => void;
  updateLocalMission: (missionId: string, updatedFields: Partial<Mission>) => void;
}) {
  const mission = row.application.mission;
  const progress = missionProgress(row.application, row.agreement);
  const nextStep = row.agreement ? agreementNextStep(row.agreement.status) : 'Échanger avec le candidat pour confirmer les derniers détails.';

  const [isEditingBrief, setIsEditingBrief] = useState(false);
  const [editDepartmentInfo, setEditDepartmentInfo] = useState('');
  const [editTeamInfo, setEditTeamInfo] = useState('');
  const [editSoftwareUsed, setEditSoftwareUsed] = useState('');
  const [editPracticalInfo, setEditPracticalInfo] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [savingBrief, setSavingBrief] = useState(false);
  const [internalNote, setInternalNote] = useState(note);

  useEffect(() => {
    setIsEditingBrief(false);
  }, [row.application.id]);

  useEffect(() => {
    setInternalNote(note);
  }, [mission?.id, note]);

  const [practicalInfoValue, setPracticalInfoValue] = useState(mission?.practicalInfo || '');

  useEffect(() => {
    setPracticalInfoValue(mission?.practicalInfo || '');
  }, [mission?.id, mission?.practicalInfo]);

  const savePracticalInfo = async (newValue: string) => {
    if (!mission?.id) return;
    try {
      await api.patchSilent(`/missions/${mission.id}`, {
        practicalInfo: newValue || null,
      });
      clearApiCache('/establishment/dashboard');
      if (row.application.mission?.establishmentId) {
        clearApiCache(`/missions/mine?establishmentId=${row.application.mission.establishmentId}`);
      }
      updateLocalMission(mission.id, { practicalInfo: newValue });
    } catch (e) {
      setError(errorMessage(e) || 'Impossible de sauvegarder les consignes.');
    }
  };

  const startEditing = () => {
    setEditDepartmentInfo(mission?.departmentInfo || '');
    setEditTeamInfo(mission?.teamInfo || '');
    setEditSoftwareUsed(mission?.softwareUsed || '');
    setEditPracticalInfo(mission?.practicalInfo || '');
    setEditDescription(mission?.description || '');
    setIsEditingBrief(true);
  };

  const saveBrief = async () => {
    if (!mission?.id) return;
    setSavingBrief(true);
    try {
      await api.patchSilent(`/missions/${mission.id}`, {
        departmentInfo: editDepartmentInfo,
        teamInfo: editTeamInfo,
        softwareUsed: editSoftwareUsed,
        practicalInfo: editPracticalInfo,
        description: editDescription,
      });
      clearApiCache('/establishment/dashboard');
      if (row.application.mission?.establishmentId) {
        clearApiCache(`/missions/mine?establishmentId=${row.application.mission.establishmentId}`);
      }

      updateLocalMission(mission.id, {
        departmentInfo: editDepartmentInfo,
        teamInfo: editTeamInfo,
        softwareUsed: editSoftwareUsed,
        practicalInfo: editPracticalInfo,
        description: editDescription,
      });

      setIsEditingBrief(false);
    } catch (e) {
      setError(errorMessage(e) || 'Impossible de sauvegarder le brief.');
    } finally {
      setSavingBrief(false);
    }
  };

  const detailItems = [
    { label: 'Service', value: getDepartmentLabel(mission?.departmentInfo) || getSectorLabel(mission?.sector) },
    { label: 'Équipe', value: mission?.teamInfo },
    { label: 'Matériel', value: mission?.equipmentInfo || readableList(mission?.equipmentAvailable, getEquipmentLabel) },
    { label: 'Logiciel', value: getSoftwareLabel(mission?.softwareUsed) },
    { label: 'Patients / jour', value: mission?.averagePatientsPerDay ? `${mission.averagePatientsPerDay}` : null },
    { label: 'Secrétariat', value: mission?.hasSecretary ? getSecretaryTypeLabel(mission.secretaryType) || 'Disponible' : null },
    { label: 'Parking', value: mission?.parkingAvailable ? 'Disponible' : null },
    { label: 'Logement', value: mission?.accommodationProvided ? 'Fourni' : null },
  ].filter((item) => item.value);

  const profile = candidateProfile?.candidate?.profile;
  const candidateFullName = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || row.application.candidate?.email || 'Candidat';

  async function openDocument(document: Document) {
    const previewWindow = openDocumentPreviewWindow();
    try {
      const res = await api.get<{ provider: string; downloadUrl: string }>(`/documents/${document.id}/download-url`);
      if (isMockStorageUrl(res.downloadUrl)) {
        previewWindow?.close();
        alert('Storage mock : aucun fichier réel à ouvrir en local.');
        return;
      }
      showDocumentInPreview(res.downloadUrl, previewWindow);
    } catch (e) {
      previewWindow?.close();
      setError(errorMessage(e));
    }
  }

  async function downloadRecruiterInvoice(conversationId: string) {
    try {
      const response = await fetch(getApiUrl(`/conversations/${conversationId}/invoices/recruiter.pdf`), {
        credentials: 'include',
      });

      if (!response.ok) throw new Error('Impossible de télécharger la facture.');

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const disposition = response.headers.get('Content-Disposition');
      const match = disposition?.match(/filename="?([^"]+)"?/);
      link.download = match?.[1] || 'facture-etablissement.pdf';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (e) {
      setError(errorMessage(e) || 'Erreur lors du téléchargement.');
    }
  }

  return (
    <section className="candidate-current-detail candidate-current-unified">
      {activeSection === 'pilotage' ? (
        <>
          <MissionCommandStrip row={row} />
          <div className="candidate-current-pilotage-grid">
            <section className="candidate-current-route" aria-label="Timeline de mission">
              <div className="candidate-current-route-head">
                <div>
                  <span>Timeline</span>
                  <strong>Avancement mission</strong>
                </div>
                <small>{nextStep}</small>
              </div>
              <div className="candidate-current-route-list">
                {progress.map((step, index) => (
                  <div key={step.key} className={`${step.done ? 'done' : ''} ${step.active ? 'active' : ''}`}>
                    <span aria-hidden="true">{step.done ? '' : index + 1}</span>
                    <div>
                      <div className="candidate-current-route-title">
                        <strong>{step.label}</strong>
                        <small>{step.status}</small>
                      </div>
                      {step.dateLabel ? <span className="candidate-current-route-date">{step.dateLabel}</span> : null}
                      <p>{step.helper}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      ) : null}

      {activeSection === 'brief' ? (
        <div className="candidate-current-tab-panel candidate-current-tab-panel-flat">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ fontSize: 18, margin: 0, color: 'var(--heading)' }}>
              {isEditingBrief ? 'Modification du brief' : 'Brief & notes'}
            </h3>
            <div style={{ display: 'flex', gap: 8 }}>
              {isEditingBrief ? (
                <>
                  <Button variant="success" disabled={savingBrief} onClick={() => void saveBrief()}>
                    {savingBrief ? 'Enregistrement...' : 'Enregistrer'}
                  </Button>
                  <Button variant="light" onClick={() => setIsEditingBrief(false)}>
                    Annuler
                  </Button>
                </>
              ) : (
                <Button variant="light" onClick={startEditing}>
                  Modifier le brief
                </Button>
              )}
            </div>
          </div>

          {isEditingBrief ? (
            <div style={{ display: 'grid', gap: 14 }}>
              <div className="candidate-current-grid">
                <div className="candidate-current-panel" style={{ display: 'grid', gap: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: 'var(--muted)' }}>Service / Département</span>
                  <Input
                    type="text"
                    value={editDepartmentInfo}
                    onChange={(e) => setEditDepartmentInfo(e.target.value)}
                    placeholder="Ex: Urgences, Cardiologie..."
                  />
                </div>
                <div className="candidate-current-panel" style={{ display: 'grid', gap: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: 'var(--muted)' }}>Équipe & Organisation</span>
                  <Input
                    type="text"
                    value={editTeamInfo}
                    onChange={(e) => setEditTeamInfo(e.target.value)}
                    placeholder="Ex: 2 infirmiers, 1 aide-soignant..."
                  />
                </div>
              </div>

              <div className="candidate-current-grid">
                <div className="candidate-current-panel" style={{ display: 'grid', gap: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: 'var(--muted)' }}>Logiciel utilisé</span>
                  <Input
                    type="text"
                    value={editSoftwareUsed}
                    onChange={(e) => setEditSoftwareUsed(e.target.value)}
                    placeholder="Ex: Doctolib, Axi Santé..."
                  />
                </div>
                <div className="candidate-current-panel" style={{ display: 'grid', gap: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: 'var(--muted)' }}>Description de la mission</span>
                  <Input
                    type="text"
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="Ex: Remplacement médecin généraliste..."
                  />
                </div>
              </div>

              <div className="candidate-current-info">
                <div style={{ display: 'grid', gap: 6 }}>
                  <h3 style={{ fontSize: 16, margin: 0, color: 'var(--heading)' }}>Consignes de l'établissement (publiées au candidat)</h3>
                  <Textarea
                    value={editPracticalInfo}
                    rows={5}
                    placeholder="Ex: consignes d'arrivée, parking, déroulement de la journée..."
                    onChange={(e) => setEditPracticalInfo(e.target.value)}
                  />
                </div>
                <label className="field" style={{ display: 'grid', gap: 6 }}>
                  <span className="label">Notes internes (privées à l'établissement)</span>
                  <Textarea
                    value={internalNote}
                    rows={5}
                    placeholder="Ex: code d'entrée, contact sur place, code parking, documents à vérifier..."
                    onChange={(event) => setInternalNote(event.target.value)}
                    onBlur={() => {
                      if (mission?.id && internalNote !== note) void saveNote(mission.id, internalNote);
                    }}
                    disabled={noteSaving}
                  />
                  <small aria-live="polite">{noteSaving ? 'Enregistrement…' : 'Enregistré automatiquement après modification.'}</small>
                </label>
              </div>
            </div>
          ) : (
            <>
              <div className="candidate-current-grid">
                <div className="candidate-current-panel">
                  <span>Mission</span>
                  <strong>{missionTypeLabel(mission?.missionType)} - {requiredLevelLabels(mission?.requiredLevels, mission?.requiredLevel)}</strong>
                  <p>{formatCompensation(row.agreement || mission || {})}</p>
                  <small>{mission?.specialty || 'Spécialité à confirmer'}</small>
                </div>
                <div className="candidate-current-panel">
                  <span>Contexte</span>
                  <strong>{getDepartmentLabel(mission?.departmentInfo) || getSectorLabel(mission?.sector) || 'Service à confirmer'}</strong>
                  <p>{mission?.teamInfo || 'Équipe et organisation à confirmer dans la messagerie.'}</p>
                  <small>{getPatientTypeLabel(mission?.patientType) || 'Patientèle à confirmer'}</small>
                </div>
              </div>

              <div className="candidate-current-info">
                <div style={{ display: 'grid', gap: 6 }}>
                  <h3 style={{ fontSize: 16, margin: 0, color: 'var(--heading)' }}>Consignes publiées (candidat)</h3>
                  <Textarea
                    value={practicalInfoValue}
                    rows={5}
                    placeholder="Aucune consigne spécifique de l'établissement renseignée. Cliquez ici pour écrire..."
                    onChange={(e) => setPracticalInfoValue(e.target.value)}
                    onBlur={(e) => void savePracticalInfo(e.target.value)}
                  />
                </div>
                <label className="field" style={{ display: 'grid', gap: 6 }}>
                  <span className="label">Notes internes (privées)</span>
                  <Textarea
                    value={internalNote}
                    rows={5}
                    placeholder="Ex: code d'entrée, contact sur place, code parking, documents à vérifier..."
                    onChange={(event) => setInternalNote(event.target.value)}
                    onBlur={() => {
                      if (mission?.id && internalNote !== note) void saveNote(mission.id, internalNote);
                    }}
                    disabled={noteSaving}
                  />
                  <small aria-live="polite">{noteSaving ? 'Enregistrement…' : 'Enregistré automatiquement après modification.'}</small>
                </label>
              </div>

              {detailItems.length > 0 ? (
                <div className="candidate-current-detail-grid">
                  {detailItems.map((item) => (
                    <div key={item.label}>
                      <span>{item.label}</span>
                      <strong>{item.value}</strong>
                    </div>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      {activeSection === 'candidat' ? (
        <div className="candidate-current-tab-panel candidate-current-tab-panel-flat">
          <div className="candidate-current-grid">
            <div className="candidate-current-panel">
              <span>Candidat</span>
              <strong>{candidateFullName}</strong>
              <p>{medicalStatusLabel(profile?.medicalStatus, profile)} - {profile?.specialty || mission?.specialty || 'Spécialité à confirmer'}</p>
              <small>{profile?.hospitalOrFaculty || 'Aucun établissement / faculté renseigné'}</small>
            </div>
            <div className="candidate-current-panel">
              <span>Contact</span>
              <strong>Coordonnées</strong>
              <p>{candidateProfile?.candidate?.email || 'Pas d\'email'}</p>
              <small>{candidateProfile?.candidate?.phone || 'Pas de téléphone'}</small>
            </div>
          </div>

          <div className="candidate-current-info">
            <div>
              <h3>Présentation / Bio</h3>
              <p>{profile?.bio || 'Le candidat n\'a pas rédigé de biographie.'}</p>
            </div>
            <div>
              <h3>Compétences & Logiciels</h3>
              <div style={{ display: 'grid', gap: 10 }}>
                {profile?.userSkills?.length ? (
                  <div>
                    <span style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Compétences validées :</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {profile.userSkills.map((item) => (
                        <Badge key={item.id} tone="success">{item.skill.name}</Badge>
                      ))}
                    </div>
                  </div>
                ) : null}
                <div>
                  <span style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Logiciels maîtrisés :</span>
                  <p>{readableList(profile?.knownSoftware, getSoftwareLabel) || 'Non précisé.'}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {activeSection === 'documents' ? (
        <div>
          <ReplacementDossier
            key={row.application.id}
            applicationId={row.application.id}
            viewer="establishment"
            conversationId={row.conversation?.id}
            paymentReleased={row.agreement?.status === 'PAYMENT_RELEASED'}
            presentation={{
              establishment: mission?.establishment ? {
                name: mission.establishment.name,
                imageUrl: mission.establishment.photos?.find(photo => photo.isPrimary && photo.url)?.url
                  || mission.establishment.photos?.find(photo => photo.url)?.url || mission.establishment.logoUrl,
                city: mission.city || mission.establishment.city,
              } : undefined,
              replacement: (profile || row.application.candidate?.profile) ? {
                name: [
                  (profile || row.application.candidate?.profile)?.firstName,
                  (profile || row.application.candidate?.profile)?.lastName,
                ].filter(Boolean).join(' ') || 'Remplaçant',
                imageUrl: (profile || row.application.candidate?.profile)?.avatarUrl,
              } : undefined,
            }}
          />
          <details className="replacement-dossier-legacy"><summary>Documents professionnels du candidat</summary><div><CandidateDocumentsPanel
          candidateProfile={candidateProfile}
          loading={profileLoading}
          openDocument={openDocument}
          /></div></details>
        </div>
      ) : null}

      {activeSection === 'payment' ? (
        <div className="candidate-current-tab-panel candidate-current-tab-panel-flat">
          <div className="candidate-current-grid">
            <div className="candidate-current-panel">
              <span>Rémunération de mission</span>
              <strong>{formatCompensation(row.agreement || mission || {})}</strong>
              <p>{row.agreement ? agreementLabel(row.agreement.status) : statusLabel(row.application.status)}</p>
              <small>{row.agreement?.terms || 'Conditions financières à retrouver dans l\'accord.'}</small>
            </div>
            <div className="candidate-current-panel">
              <span>Détails financiers</span>
              <strong>Honoraires nets : {row.agreement ? `${row.agreement.candidateAmount} €` : '—'}</strong>
              <p>Frais de service Mely : {row.agreement ? `${row.agreement.platformFee} €` : '—'}</p>
              <small>Montant total payé : {row.agreement ? `${row.agreement.amount} €` : '—'}</small>
            </div>
          </div>

          {row.agreement?.invoices?.length ? (
            <div style={{ marginTop: 20 }}>
              <h3 style={{ fontSize: 16, margin: '0 0 10px 0', color: 'var(--heading)' }}>Factures & Justificatifs</h3>
              <div className="table-wrap" style={{ background: '#fff', padding: 8, borderRadius: 8, border: '1px solid var(--line)' }}>
                <table style={{ width: '100%' }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: 'left', padding: '8px 12px' }}>N° Facture</th>
                      <th style={{ textAlign: 'left', padding: '8px 12px' }}>Type</th>
                      <th style={{ textAlign: 'left', padding: '8px 12px' }}>Montant</th>
                      <th style={{ textAlign: 'left', padding: '8px 12px' }}>Date d'émission</th>
                      <th style={{ textAlign: 'left', padding: '8px 12px' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {row.agreement.invoices.map((inv) => (
                      <tr key={inv.id} style={{ borderTop: '1px solid var(--line)' }}>
                        <td style={{ padding: '8px 12px' }}><strong>{inv.number}</strong></td>
                        <td style={{ padding: '8px 12px' }}>{inv.type === 'RECRUITER_INVOICE' ? 'Facture Établissement' : 'Justificatif Candidat'}</td>
                        <td style={{ padding: '8px 12px' }}>{inv.amount.toLocaleString('fr-FR', { style: 'currency', currency: inv.currency })}</td>
                        <td style={{ padding: '8px 12px' }}>{formatDate(inv.issuedAt)}</td>
                        <td style={{ padding: '8px 12px' }}>
                          {inv.type === 'RECRUITER_INVOICE' ? (
                            <Button
                              variant="light"
                              onClick={() => void downloadRecruiterInvoice(row.conversation?.id || '')}
                            >
                              Télécharger
                            </Button>
                          ) : (
                            <span style={{ fontSize: 12, color: 'var(--muted)' }}>Candidat</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          <div className="actions" style={{ marginTop: 20 }}>
            {row.application.conversation ? (
              <LinkButton href={getEstablishmentConversationPath(row.application.conversation.id)}>Contacter le candidat</LinkButton>
            ) : null}
            {mission?.id ? (
              <LinkButton href={`/establishment/missions/${mission.id}`} variant="light">Voir l'annonce</LinkButton>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function CandidateDocumentsPanel({
  candidateProfile,
  loading,
  openDocument,
}: {
  candidateProfile: CandidateProfileForApplication | null;
  loading: boolean;
  openDocument: (doc: Document) => Promise<void>;
}) {
  if (loading) return <LoadingCard label="Chargement des documents du candidat..." />;
  if (!candidateProfile) return <Alert type="info">Profil du candidat indisponible.</Alert>;

  const documents = candidateProfile.candidate.documents || [];

  return (
    <div className="candidate-current-tab-panel candidate-current-tab-panel-flat">
      <div className="candidate-current-documents">
        <div>
          <span>Documents validés</span>
          <strong>Pièces justificatives du candidat</strong>
          <p>Documents professionnels vérifiés par Mely pour ce candidat.</p>
        </div>

        <div className="table-wrap" style={{ marginTop: 14, background: '#fff', padding: 8, borderRadius: 8, border: '1px solid var(--line)' }}>
          <table style={{ width: '100%' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left', padding: '8px 12px' }}>Type</th>
                <th style={{ textAlign: 'left', padding: '8px 12px' }}>Fichier</th>
                <th style={{ textAlign: 'left', padding: '8px 12px' }}>Vérification</th>
                <th style={{ textAlign: 'left', padding: '8px 12px' }}>Date</th>
                <th style={{ textAlign: 'left', padding: '8px 12px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((doc) => (
                <tr key={doc.id} style={{ borderTop: '1px solid var(--line)' }}>
                  <td style={{ padding: '8px 12px' }}><strong>{documentTypeLabel(doc.documentType)}</strong></td>
                  <td style={{ padding: '8px 12px' }}>{doc.fileName}</td>
                  <td style={{ padding: '8px 12px' }}>
                    <Badge tone={doc.verificationStatus === 'APPROVED' ? 'success' : 'neutral'}>
                      {statusLabel(doc.verificationStatus)}
                    </Badge>
                  </td>
                  <td style={{ padding: '8px 12px' }}>{formatDate(doc.createdAt)}</td>
                  <td style={{ padding: '8px 12px' }}>
                    <Button variant="light" onClick={() => void openDocument(doc)}>
                      Voir
                    </Button>
                  </td>
                </tr>
              ))}
              {documents.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '16px var(--muted)' }}>
                    Aucun document professionnel validé disponible pour ce candidat.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
