'use client';

import { SectionTabs } from '@/components/SectionTabs';
import { useEffect, useMemo, useState } from 'react';
import { api, clearApiCache, isMockStorageUrl, subscribeApiCache } from '@/lib/api';
import { agreementLabel, agreementNextStep, conversationForApplication, latestAgreement } from '@/lib/candidate-workspace';
import { formatCompensation, formatDate } from '@/lib/format';
import { statusLabel } from '@/lib/labels';
import { getCandidateConversationPath } from '@/lib/mission-links';
import { missionProgress } from '@/lib/mission-progress';
import type { ReplacementDossierData } from '@/lib/replacement-dossier';
import { getDepartmentLabel, getEquipmentLabel, getSecretaryTypeLabel, getSectorLabel, getSoftwareLabel } from '@/lib/profile-options';
import type { Application, Conversation, Mission, MissionAgreement } from '@/lib/types';
import { useAutoRefresh } from '@/lib/use-auto-refresh';
import { Alert, Button, EmptyState, Input, LinkButton, LoadingCard, PageHeader } from '@/components/ui';
import { errorMessage } from '@/lib/user-facing';
import { ReplacementDossier } from '@/components/ReplacementDossier';
import { ProfileAvatar } from '@/components/ProfileAvatar';

type MissionRow = {
  application: Application;
  conversation: Conversation | null;
  agreement: MissionAgreement | null;
  startDate?: string | null;
};

type MissionSection = 'pilotage' | 'brief' | 'lieu' | 'documents' | 'conditions';

const missionSections: Array<{ id: MissionSection; label: string }> = [
  { id: 'pilotage', label: "Vue d'ensemble" },
  { id: 'brief', label: 'Brief' },
  { id: 'lieu', label: 'Lieu & contact' },
  { id: 'documents', label: 'Dossier du remplacement' },
  { id: 'conditions', label: 'Rémunération & actions' },
];

type UploadResponse = {
  documentId: string;
  uploadUrl: string;
  method: string;
  headers: Record<string, string>;
};

type MissionDocumentDay = {
  key: string;
  label: string;
  dateLabel: string;
  uploadNamePrefix: string;
};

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
    return { primary: 'À confirmer', secondary: 'Fin à confirmer' };
  }

  return {
    primary: formatDate(start),
    secondary: end ? `Fin ${formatDate(end)}` : 'Fin à confirmer',
  };
}

function missionSortValue(row: MissionRow) {
  const start = row.startDate ? new Date(row.startDate).getTime() : Number.MAX_SAFE_INTEGER;
  return Number.isNaN(start) ? Number.MAX_SAFE_INTEGER : start;
}

function establishmentAddress(mission?: Mission) {
  const establishment = mission?.establishment;
  return [
    mission?.location || establishment?.address,
    mission?.city || establishment?.city,
    establishment?.country,
  ].filter(Boolean).join(', ') || 'Adresse à confirmer';
}

function readableList(values?: string[] | null, mapper?: (val: string) => string) {
  if (!values?.length) return null;
  return mapper ? values.map(mapper).join(', ') : values.join(', ');
}

function localDateFromMissionDay(value?: string | null) {
  const day = value?.slice(0, 10);
  if (!day) return null;
  const date = new Date(`${day}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dayKey(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addCalendarDays(value: Date, count: number) {
  const date = new Date(value.getFullYear(), value.getMonth(), value.getDate());
  date.setDate(date.getDate() + count);
  return date;
}

function missionDocumentDays(application: Application, agreement?: MissionAgreement | null): MissionDocumentDay[] {
  const start = localDateFromMissionDay(missionStart(application, agreement));
  const end = localDateFromMissionDay(missionEnd(application, agreement)) || start;
  if (!start || !end || end < start) {
    return [{
      key: 'undated',
      label: 'Journée à confirmer',
      dateLabel: 'Planning à confirmer',
      uploadNamePrefix: 'journee-a-confirmer',
    }];
  }

  const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
  return Array.from({ length: days }, (_, index) => {
    const date = addCalendarDays(start, index);
    const key = dayKey(date);
    return {
      key,
      label: `Jour ${index + 1}`,
      dateLabel: formatDate(key),
      uploadNamePrefix: key,
    };
  });
}

function rowPriority(row: MissionRow) {
  const start = startDateTime(row.application, row.agreement);
  const end = endDateTime(row.application, row.agreement);
  const now = new Date();
  if (end && now > end) return 4;
  if (start && end && now >= start && now <= end) return 0;
  if (start && start.getTime() - now.getTime() <= 24 * 3600000) return 1;
  if (row.agreement?.status === 'PROPOSED') return 2;
  return 3;
}

function mapsHref(address: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

function mapsEmbedHref(address: string) {
  return `https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed`;
}

export default function CandidateCurrentMissionsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeSection, setActiveSection] = useState<MissionSection>('pilotage');
  const [applicationId, setApplicationId] = useState('');
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const section = missionSections.find(item => item.id === params.get('section'));
    if (section) setActiveSection(section.id);
    setApplicationId(params.get('application') || '');
  }, []);

  function selectSection(section: MissionSection) {
    setActiveSection(section);
    const url = new URL(window.location.href);
    url.searchParams.set('section', section);
    window.history.replaceState(null, '', url);
  }

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribeApplications = subscribeApiCache<Application[]>('/me/applications', setApplications);
    const unsubscribeConversations = subscribeApiCache<Conversation[]>('/conversations', setConversations);

    Promise.all([
      api.get<Application[]>('/me/applications'),
      api.get<Conversation[]>('/conversations'),
    ]).then(([nextApplications, nextConversations]) => {
      setApplications(nextApplications);
      setConversations(nextConversations);
    }).catch((e: Error) => {
      setError(errorMessage(e));
    }).finally(() => setLoading(false));

    return () => {
      unsubscribeApplications();
      unsubscribeConversations();
    };
  }, []);

  useAutoRefresh(async () => {
    const [nextApplications, nextConversations] = await Promise.all([
      api.reload<Application[]>('/me/applications'),
      api.reload<Conversation[]>('/conversations'),
    ]);
    setApplications(nextApplications);
    setConversations(nextConversations);
  }, { enabled: !loading });

  const rows = useMemo(() => {
    return applications
      .map((application) => {
        const conversation = conversationForApplication(application, conversations);
        const agreement = latestAgreement(conversation);
        return {
          application,
          conversation,
          agreement,
          startDate: missionStart(application, agreement),
        };
      })
      .filter((row) => {
        const agreementStatus = row.agreement?.status;
        return row.application.status === 'ACCEPTED'
          || ['PROPOSED', 'PAYMENT_REQUIRED', 'FUNDS_SECURED', 'COMPLETED', 'PAYMENT_RELEASED'].includes(agreementStatus || '');
      })
      .sort((a, b) => missionSortValue(a) - missionSortValue(b));
  }, [applications, conversations]);

  const priorityRow = useMemo(() => {
    return [...rows].sort((a, b) => rowPriority(a) - rowPriority(b) || missionSortValue(a) - missionSortValue(b))[0] || null;
  }, [rows]);

  const selectedRow = rows.find(row => row.application.id === applicationId) || priorityRow;

  if (loading) return <LoadingCard label="Chargement de vos missions en cours..." />;

  return (
    <>
      <PageHeader
        title={<>Missions <em>en cours</em></>}
        description="Votre suivi de mission côté candidat : départ, consignes, établissement et prochaines actions."
      />

      {error ? <Alert type="error">{error}</Alert> : null}

      {rows.length === 0 ? (
        <EmptyState
          title="Aucune mission en cours"
          description="Une mission apparaît ici dès qu’une candidature est acceptée ou qu’une proposition est envoyée par un établissement."
          action={<LinkButton href="/app/search">Trouver une mission</LinkButton>}
        />
      ) : (
        <>
          {rows.length > 1 && (
            <label className="field mission-picker">
              <span className="label">Votre mission</span>
              <select className="select" value={selectedRow?.application.id} onChange={event => {
                setApplicationId(event.target.value);
                const url = new URL(window.location.href);
                url.searchParams.set('application', event.target.value);
                window.history.replaceState(null, '', url);
              }}>
                {rows.map(({ application, startDate }) => (
                  <option key={application.id} value={application.id}>
                    {application.mission?.title || 'Mission'} · {application.mission?.establishment?.name || application.mission?.city} · {startDate ? formatDate(startDate) : 'Date à confirmer'}
                  </option>
                ))}
              </select>
            </label>
          )}
          <SectionTabs label="Sections de la mission sélectionnée" options={missionSections} active={activeSection} onSelect={selectSection} />

          <div className="candidate-current-layout">
            {selectedRow ? (
              <MissionControlPanel key={selectedRow.application.id} row={selectedRow} activeSection={activeSection} />
            ) : null}
          </div>
        </>
      )}
    </>
  );
}

function MissionCommandStrip({ row }: { row: MissionRow }) {
  const mission = row.application.mission;
  const address = establishmentAddress(mission);
  const hasAddress = address !== 'Adresse à confirmer';
  const dates = missionDateRange(row.application, row.agreement);
  return (
    <section className="candidate-command-strip mission-folio-command" aria-label="Mission prioritaire">
      <div className="candidate-command-main">
        <span>Votre mission</span>
        <h2>{mission?.title || 'Mission confirmée'}</h2>
        <p>{mission?.establishment?.name || mission?.city || 'Établissement à confirmer'} - {address}</p>
      </div>
      <div className="candidate-command-stat">
        <span>Début</span>
        <strong>{dates.primary}</strong>
        <small>{dates.secondary}</small>
      </div>
      <div className="candidate-command-stat">
        <span>Statut</span>
        <strong>{row.agreement ? agreementLabel(row.agreement.status) : statusLabel(row.application.status)}</strong>
        <small>{agreementNextStep(row.agreement?.status)}</small>
      </div>
      <div className="candidate-command-actions">
        {row.conversation ? (
          <LinkButton href={getCandidateConversationPath(row.conversation.id)} variant="secondary">
            <span className="command-action-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false">
                <path d="M4 6.8C4 5.8 4.8 5 5.8 5h12.4c1 0 1.8.8 1.8 1.8v7.4c0 1-.8 1.8-1.8 1.8H9l-4.2 3v-3.2c-.5-.3-.8-.9-.8-1.6V6.8Z" />
              </svg>
            </span>
            Message
          </LinkButton>
        ) : null}
        {hasAddress ? (
          <a className="btn btn-light" href={mapsHref(address)} target="_blank" rel="noreferrer">
            <span className="command-action-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false">
                <path d="M12 21s6-5.3 6-11a6 6 0 0 0-12 0c0 5.7 6 11 6 11Z" />
                <path d="M12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4Z" />
              </svg>
            </span>
            Itinéraire
          </a>
        ) : null}
      </div>
    </section>
  );
}

function MissionControlPanel({ row, activeSection }: { row: MissionRow; activeSection: MissionSection }) {
  const mission = row.application.mission;
  const establishment = mission?.establishment;
  const establishmentPhoto = establishment?.photos?.find(photo => photo.isPrimary && photo.url)?.url
    || establishment?.photos?.find(photo => photo.url)?.url || establishment?.logoUrl;
  const candidate = row.conversation?.application?.candidate?.profile || row.application.candidate?.profile;
  const candidateName = [candidate?.firstName, candidate?.lastName].filter(Boolean).join(' ');
  const dossierPath = `/applications/${row.application.id}/dossier`;
  const [dossierState, setDossierState] = useState<{ path: string; data: ReplacementDossierData | null; loading: boolean }>({ path: dossierPath, data: null, loading: true });
  useEffect(() => {
    if (activeSection !== 'pilotage') return;
    let active = true;
    setDossierState({ path: dossierPath, data: null, loading: true });
    const update = (data: ReplacementDossierData) => {
      if (active) setDossierState({ path: dossierPath, data, loading: false });
    };
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      void api.reload<ReplacementDossierData>(dossierPath).then(update).catch(() => {
        if (active) setDossierState({ path: dossierPath, data: null, loading: false });
      });
    };
    const unsubscribe = subscribeApiCache<ReplacementDossierData>(dossierPath, update);
    refresh();
    const timer = window.setInterval(refresh, 15_000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      unsubscribe();
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [activeSection, dossierPath]);
  const dossier = dossierState.path === dossierPath ? dossierState.data : null;
  const dossierLoading = dossierState.path !== dossierPath || dossierState.loading;
  const progress = missionProgress(row.application, row.agreement, dossier, dossierLoading);
  const completed = progress.filter(step => step.done).length;
  const percent = completed / progress.length * 100;
  const address = establishmentAddress(mission);
  const hasAddress = address !== 'Adresse à confirmer';
  const detailItems = [
    { label: 'Service', value: getDepartmentLabel(mission?.departmentInfo) || getSectorLabel(mission?.sector) },
    { label: 'Équipe', value: mission?.teamInfo },
    { label: 'Matériel', value: mission?.equipmentInfo || readableList(mission?.equipmentAvailable, getEquipmentLabel) },
    { label: 'Logiciel', value: getSoftwareLabel(mission?.softwareUsed || establishment?.softwareUsed) },
    { label: 'Patients / jour', value: mission?.averagePatientsPerDay ? `${mission.averagePatientsPerDay}` : null },
    { label: 'Secrétariat', value: mission?.hasSecretary ? getSecretaryTypeLabel(mission.secretaryType) || 'Disponible' : null },
    { label: 'Parking', value: mission?.parkingAvailable ? 'Disponible' : null },
    { label: 'Logement', value: mission?.accommodationProvided ? 'Fourni' : null },
  ].filter((item) => item.value);

  const nextStep = progress.find(step => step.active)?.nextAction || 'Toutes les étapes sont terminées.';
  return (
    <section className="candidate-current-detail candidate-current-unified mission-folio">
      {activeSection === 'pilotage' ? <MissionCommandStrip row={row} /> : null}

      {activeSection === 'pilotage' ? (
        <>
          <div className="candidate-current-pilotage-grid">
            <section className="candidate-current-route mission-folio-route" aria-label="Suivi de mission">
              <div className="candidate-current-route-head">
                <div className="mission-folio-intro">
                  <span>Votre remplacement</span>
                  <h2>Suivi de <em>mission</em></h2>
                  <p>De l’accord au règlement, votre mission en un coup d’œil.</p>
                </div>
                {establishmentPhoto || candidateName ? (
                  <div className="mission-folio-people">
                    {establishmentPhoto ? (
                      <div className="mission-folio-place">
                        <ProfileAvatar src={establishmentPhoto} name={establishment?.name || 'Établissement'} className="mission-folio-place-photo" decorative />
                        <div>
                          <strong>{establishment?.name || 'Établissement'}</strong>
                          {mission?.city || establishment?.city ? <span>{mission?.city || establishment?.city}</span> : null}
                        </div>
                      </div>
                    ) : null}
                    {candidateName ? (
                      <div className="mission-folio-person">
                        <ProfileAvatar src={candidate?.avatarUrl} name={candidateName} decorative />
                        <div><strong>{candidateName}</strong><span>Remplacement</span></div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
                <div className="mission-folio-progress">
                  <strong><svg viewBox="0 0 48 48" aria-hidden="true">
                    <circle cx="24" cy="24" r="21" />
                    <circle cx="24" cy="24" r="21" pathLength="100" strokeDasharray={`${percent} 100`} />
                  </svg>{String(completed).padStart(2, '0')}<span> / {String(progress.length).padStart(2, '0')}</span></strong>
                  <span>étapes terminées</span>
                  <div className="mission-folio-progress-track" aria-hidden="true"><span style={{ width: `${percent}%` }} /></div>
                </div>
                <div className="mission-folio-next">
                  <span>À suivre</span>
                  <p>{nextStep}</p>
                </div>
              </div>
              <div className="candidate-current-route-list" aria-busy={dossierLoading}>
                {progress.map((step, index) => (
                  <div key={step.key} data-mission-step={step.key} aria-current={step.active ? 'step' : undefined} className={`${step.done ? 'done' : ''} ${step.active ? 'active' : ''}`}>
                    <span aria-hidden="true">{step.done ? '' : String(index + 1).padStart(2, '0')}</span>
                    <div>
                      <div className="candidate-current-route-title">
                        <strong>{step.label}</strong>
                        <small>{step.status}</small>
                      </div>
                      <p>{step.helper}</p>
                      {step.dateLabel ? <span className="candidate-current-route-date">{step.dateLabel}</span> : null}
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
          <div className="candidate-current-info">
            <div>
              <h3>Consignes de l’établissement</h3>
              <p>{mission?.practicalInfo || mission?.description || 'Les consignes détaillées seront ajoutées par l’établissement ou envoyées dans la messagerie.'}</p>
            </div>
            <div>
              <h3>Matériel & environnement</h3>
              <p>{mission?.equipmentInfo || readableList(mission?.equipmentAvailable, getEquipmentLabel) || 'Matériel à confirmer avant le départ.'}</p>
            </div>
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
        </div>
      ) : null}

      {activeSection === 'lieu' ? (
        <div className="candidate-current-tab-panel candidate-current-tab-panel-flat">
          <div className="candidate-current-grid">
            <div className="candidate-current-panel candidate-current-map-panel">
              <span>Adresse</span>
              <strong>{address}</strong>
              <p>{mission?.city || establishment?.city || 'Ville à confirmer'}</p>
              <div className="candidate-command-map candidate-current-address-map">
                {hasAddress ? (
                  <iframe
                    title={`Carte de ${mission?.title || 'la mission'}`}
                    src={mapsEmbedHref(address)}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                ) : (
                  <div className="candidate-command-map-empty">Adresse à confirmer</div>
                )}
                <div className="candidate-command-map-label">
                  <span>Adresse mission</span>
                  <strong>{address}</strong>
                </div>
              </div>
              {hasAddress ? <a className="btn btn-light" href={mapsHref(address)} target="_blank" rel="noreferrer">Ouvrir l’itinéraire</a> : null}
            </div>
            <div className="candidate-current-panel">
              <span>Contact</span>
              <strong>{establishment?.name || 'Établissement à confirmer'}</strong>
              <p>{establishment?.phone || establishment?.email || 'Contact via la messagerie Mely'}</p>
              <small>{establishment?.website || 'Site web non renseigné'}</small>
            </div>
          </div>

          <div className="candidate-current-info">
            <div>
              <h3>Accès</h3>
              <p>{mission?.parkingAvailable ? 'Parking disponible.' : 'Parking à confirmer.'} {mission?.accommodationProvided ? 'Logement fourni.' : 'Logement non renseigné.'}</p>
            </div>
            <div>
              <h3>Point de contact</h3>
              <p>{row.conversation ? 'Conversation ouverte avec l’établissement.' : 'Aucune conversation rattachée pour le moment.'}</p>
            </div>
          </div>
        </div>
      ) : null}

      {activeSection === 'documents' ? (
        <div>
          <ReplacementDossier
            key={row.application.id}
            applicationId={row.application.id}
            viewer="candidate"
            conversationId={row.conversation?.id}
            paymentReleased={row.agreement?.status === 'PAYMENT_RELEASED'}
            presentation={{
              establishment: establishment ? { name: establishment.name, imageUrl: establishmentPhoto, city: mission?.city || establishment.city } : undefined,
              replacement: candidateName ? { name: candidateName, imageUrl: candidate?.avatarUrl } : undefined,
            }}
          />
          <details className="replacement-dossier-legacy"><summary>Fichiers produits pendant la mission</summary><div><MissionDocumentsPanel row={row} /></div></details>
        </div>
      ) : null}

      {activeSection === 'conditions' ? (
        <div className="candidate-current-tab-panel candidate-current-tab-panel-flat">
          <div className="candidate-current-grid">
            <div className="candidate-current-panel">
              <span>Rémunération</span>
              <strong>{formatCompensation(row.agreement || mission || {})}</strong>
              <p>{row.agreement ? agreementLabel(row.agreement.status) : statusLabel(row.application.status)}</p>
              <small>{row.agreement?.terms || 'Conditions à retrouver dans la proposition ou la messagerie.'}</small>
            </div>
            <div className="candidate-current-panel">
              <span>Prochaine action</span>
              <strong>{nextStep}</strong>
              <p>Le statut et les prochaines étapes restent disponibles directement dans le suivi de mission.</p>
            </div>
          </div>

          <div className="actions">
            {row.conversation ? <LinkButton href={getCandidateConversationPath(row.conversation.id)}>Contacter l’établissement</LinkButton> : null}
            {mission?.id ? <LinkButton href={`/app/missions/${mission.id}`} variant="light">Voir la mission</LinkButton> : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function MissionDocumentsPanel({ row }: { row: MissionRow }) {
  const documentDays = useMemo(() => missionDocumentDays(row.application, row.agreement), [row.application, row.agreement]);
  const [filesByDay, setFilesByDay] = useState<Record<string, File[]>>({});
  const [submittingDay, setSubmittingDay] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const missionTitle = row.application.mission?.title || 'mission';
  const selectedCount = Object.values(filesByDay).reduce((total, files) => total + files.length, 0);

  useEffect(() => {
    setFilesByDay({});
    setSubmittingDay(null);
    setMessage(null);
    setError(null);
  }, [row.application.id, row.agreement?.id]);

  function setDayFiles(dayKey: string, files: File[]) {
    setFilesByDay((current) => ({
      ...current,
      [dayKey]: files,
    }));
    setMessage(null);
    setError(null);
  }

  async function uploadFiles(day: MissionDocumentDay) {
    const files = filesByDay[day.key] || [];
    if (files.length === 0) return;
    setSubmittingDay(day.key);
    setMessage(null);
    setError(null);
    try {
      for (const file of files) {
        const categorizedFileName = `${day.uploadNamePrefix} - ${file.name}`;
        const uploadResponse = await api.postSilent<UploadResponse>('/documents/upload-url', {
          documentType: 'OTHER',
          fileName: categorizedFileName,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
        });

        if (!isMockStorageUrl(uploadResponse.uploadUrl)) {
          const put = await fetch(uploadResponse.uploadUrl, {
            method: uploadResponse.method,
            headers: uploadResponse.headers,
            body: file,
          });
          if (!put.ok) throw new Error(`Upload impossible pour ${file.name}.`);
        }

        await api.postSilent(`/documents/${uploadResponse.documentId}/confirm-upload`, {});
      }
      clearApiCache('/me/documents');
      setFilesByDay((current) => ({
        ...current,
        [day.key]: [],
      }));
      setMessage(`${files.length} ${files.length === 1 ? 'fichier ajouté' : 'fichiers ajoutés'} pour ${day.label.toLowerCase()} - ${day.dateLabel}.`);
    } catch (e) {
      setError(errorMessage(e) || 'Upload impossible.');
    } finally {
      setSubmittingDay(null);
    }
  }

  return (
    <div className="candidate-current-tab-panel candidate-current-tab-panel-flat">
      <div className="candidate-current-documents">
        <div>
          <span>Documents de mission</span>
          <strong>Fichiers produits par journée</strong>
          <p>Ajoutez les documents générés pendant chaque journée de la mission {missionTitle}. Chaque envoi est classé avec la date correspondante dans votre dossier documents Mely.</p>
        </div>

        <div className="candidate-current-doc-summary">
          <div>
            <span>Durée couverte</span>
            <strong>{documentDays.length} journée{documentDays.length > 1 ? 's' : ''}</strong>
          </div>
          <div>
            <span>Fichiers prêts</span>
            <strong>{selectedCount}</strong>
          </div>
        </div>

        <div className="candidate-current-day-documents">
          {documentDays.map((day) => {
            const files = filesByDay[day.key] || [];
            const isSubmitting = submittingDay === day.key;
            return (
              <section key={day.key} className="candidate-current-day-document">
                <div className="candidate-current-day-head">
                  <div>
                    <span>{day.label}</span>
                    <strong>{day.dateLabel}</strong>
                  </div>
                  <small>{files.length ? `${files.length} ${files.length === 1 ? 'fichier' : 'fichiers'}` : 'Aucun fichier'}</small>
                </div>

                <label className="candidate-current-dropzone">
                  <Input
                    type="file"
                    multiple
                    onChange={(event) => setDayFiles(day.key, Array.from(event.target.files || []))}
                  />
                  <strong>{files.length ? `${files.length} ${files.length === 1 ? 'fichier sélectionné' : 'fichiers sélectionnés'}` : 'Sélectionner les documents du jour'}</strong>
                  <span>Compte rendu, feuilles de soin, justificatifs ou pièces utiles produits ce jour-là.</span>
                </label>

                {files.length > 0 ? (
                  <div className="candidate-current-file-list">
                    {files.map((file) => (
                      <div key={`${day.key}-${file.name}-${file.size}`}>
                        <strong>{file.name}</strong>
                        <span>{Math.max(1, Math.round(file.size / 1024))} Ko</span>
                      </div>
                    ))}
                  </div>
                ) : null}

                <div className="actions">
                  <Button type="button" disabled={files.length === 0 || Boolean(submittingDay)} onClick={() => void uploadFiles(day)}>
                    {isSubmitting ? 'Envoi...' : 'Envoyer cette journée'}
                  </Button>
                </div>
              </section>
            );
          })}
        </div>

        {message ? <Alert type="success">{message}</Alert> : null}
        {error ? <Alert type="error">{error}</Alert> : null}
        <div className="actions">
          <LinkButton href="/app/profile" variant="light">Voir mon dossier</LinkButton>
        </div>
      </div>
    </div>
  );
}
