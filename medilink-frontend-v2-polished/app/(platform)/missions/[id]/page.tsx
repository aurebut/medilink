'use client';

import { MelyBrand } from '@/components/MelyBrand';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { MissionDeleteButton } from '@/components/MissionDeleteButton';
import { MissionShareActions } from '@/components/MissionShareActions';
import { Alert, Badge, Card, LinkButton, LoadingCard } from '@/components/ui';
import { api } from '@/lib/api';
import { formatCompensation, formatDate } from '@/lib/format';
import { missionTypeLabel, requiredLevelLabels, statusLabel } from '@/lib/labels';
import { getDepartmentLabel, getPatientTypeLabel, getSoftwareLabel } from '@/lib/profile-options';
import { getMissionApplyPath } from '@/lib/mission-links';
import { defaultRouteForUser, isEstablishmentRole } from '@/lib/routes';
import type { Mission } from '@/lib/types';
import { useAutoRefresh } from '@/lib/use-auto-refresh';
import { PhotoCarousel } from '@/components/PhotoCarousel';
import { userFacingError } from '@/lib/user-facing';

function sectorLabel(value?: string | null) {
  const labels: Record<string, string> = {
    SECTEUR_1: 'Secteur 1',
    SECTEUR_2: 'Secteur 2',
    SECTEUR_3: 'Secteur 3',
  };
  return value ? labels[value] || value : '-';
}

export default function MissionPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const cachedMission = api.getSync<Mission>(`/missions/${id}`);
  const [mission, setMission] = useState<Mission | null>(cachedMission || null);
  const [canManageMission, setCanManageMission] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!cachedMission);

  const loadMission = useCallback(async (options: { silent?: boolean; reload?: boolean } = {}) => {
    if (authLoading) return;
    if (!options.silent) {
      const nextCachedMission = options.reload ? null : api.getSync<Mission>(`/missions/${id}`);
      if (nextCachedMission) {
        setMission(nextCachedMission);
        setLoading(false);
      } else {
        setLoading(true);
      }
    }
    setError(null);
    setCanManageMission(false);

    try {
      const read = options.reload ? api.reload : api.get;
      if (isEstablishmentRole(user?.role)) {
        try {
          const managedMission = await read<Mission>(`/missions/mine/${id}`);
          setMission(managedMission);
          setCanManageMission(true);
          return;
        } catch {
          // If this establishment does not manage the mission, fall through to the public view.
        }
      }

      setMission(await read<Mission>(`/missions/${id}`));
    } catch (caught) {
      setMission(null);
      setError(userFacingError(caught, 'Impossible de charger cette mission.'));
    } finally {
      if (!options.silent) setLoading(false);
    }
  }, [authLoading, id, user]);

  useEffect(() => {
    void loadMission();
  }, [loadMission]);

  useAutoRefresh(() => loadMission({ silent: true, reload: true }), { enabled: !authLoading && !loading });

  const applyPath = useMemo(() => getMissionApplyPath(id), [id]);
  const homeHref = !authLoading && user ? defaultRouteForUser(user) : '/';
  const hasContextDetails = Boolean(
    mission?.sector ||
    mission?.patientType ||
    mission?.softwareUsed ||
    mission?.hasSecretary != null ||
    mission?.departmentInfo ||
    mission?.teamInfo ||
    mission?.equipmentInfo ||
    mission?.practicalInfo ||
    mission?.accommodationProvided != null ||
    mission?.parkingAvailable != null,
  );

  return (
    <main className="landing-page public-mission-page">
      <div className="container">
        <nav className="public-nav">
          <Link href={homeHref} className="brand">
            <MelyBrand />
          </Link>
          <div className="nav-actions">
            {authLoading ? null : user ? (
              <LinkButton variant="light" href={defaultRouteForUser(user)}>Mon espace</LinkButton>
            ) : (
              <>
                <LinkButton variant="light" href="/login">Connexion</LinkButton>
                <LinkButton href="/register">Créer un compte</LinkButton>
              </>
            )}
          </div>
        </nav>

        {loading || authLoading ? <LoadingCard label="Chargement de la mission..." /> : null}
        {error ? (
          <Alert type="error">
            {error}{' '}
            <button
              type="button"
              className="link-button"
              onClick={() => void loadMission({ reload: true })}
            >
              Réessayer
            </button>
          </Alert>
        ) : null}

        {!loading && !authLoading && mission ? (
          <>
            <section className="public-mission-hero">
              <PhotoCarousel photos={mission?.establishment?.photos} alt={mission.establishment?.name} />
              <div className="hero-info">
                <div className="section-heading">
                  <div className="kicker">{canManageMission ? 'Mission établissement' : 'Mission médicale'}</div>
                  <h1>{mission.title}</h1>
                  <p>{mission.establishment?.name || 'Établissement'} - {mission.city}</p>
                </div>
                <div className="actions">
                  {canManageMission ? (
                    <>
                      <LinkButton variant="light" href="/establishment/missions">Retour aux missions</LinkButton>
                      <LinkButton href={`/establishment/missions/${mission.id}`}>Gérer dans mon espace</LinkButton>
                      {mission.status === 'PUBLISHED' ? (
                        <MissionShareActions missionId={mission.id} showUrl showPublicLink={false} />
                      ) : null}
                      <MissionDeleteButton
                        mission={mission}
                        onDeleted={() => router.push('/establishment/missions')}
                      />
                    </>
                  ) : (
                    user?.role === 'CANDIDATE' ? (
                      <LinkButton href={applyPath}>Postuler</LinkButton>
                    ) : user ? (
                      <LinkButton href={defaultRouteForUser(user)}>Retour à mon espace</LinkButton>
                    ) : (
                      <LinkButton href={`/login?next=${encodeURIComponent(applyPath)}`}>Se connecter pour postuler</LinkButton>
                    )
                  )}
                </div>
              </div>
            </section>

            <div className="grid-2">
              <Card className="mission-context-card">
                <h2>Détails</h2>
                <p>{mission.description || 'Aucune description.'}</p>
                <div className="tag-list">
                  <Badge>{missionTypeLabel(mission.missionType)}</Badge>
                  <Badge tone="neutral">{requiredLevelLabels(mission.requiredLevels, mission.requiredLevel)}</Badge>
                  {canManageMission && (
                    <Badge tone={mission.status === 'PUBLISHED' ? 'success' : 'warning'}>{statusLabel(mission.status)}</Badge>
                  )}
                  {mission.tags?.map((tag) => <Badge key={tag.id} tone="neutral">#{tag.tag}</Badge>)}
                </div>
              </Card>

              <Card className="card-highlight">
                <h2>Informations pratiques</h2>
                <div className="info-list">
                  <div><span>Date</span><strong>{formatDate(mission.startDate)}</strong></div>
                  <div><span>Horaire</span><strong>{mission.startTime || '-'} {mission.endTime ? `- ${mission.endTime}` : ''}</strong></div>
                  <div><span>Durée</span><strong>{mission.durationHours || '-'} h</strong></div>
                  <div><span>Rémunération</span><strong>{formatCompensation(mission)}</strong></div>
                  <div><span>Localisation</span><strong>{mission.location || mission.city}</strong></div>
                  {mission.sector ? <div><span>Secteur conventionné</span><strong>{sectorLabel(mission.sector)}</strong></div> : null}
                </div>
              </Card>
            </div>

            {hasContextDetails ? (
              <Card>
                <h2>Contexte de la mission</h2>
                <div className="info-list">
                  {mission.patientType ? <div><span>Patientèle</span><strong>{getPatientTypeLabel(mission.patientType)}</strong></div> : null}
                  {mission.softwareUsed ? <div><span>Logiciel utilisé</span><strong>{getSoftwareLabel(mission.softwareUsed)}</strong></div> : null}
                  {mission.hasSecretary != null ? <div><span>Secrétaire</span><strong>{mission.hasSecretary ? 'Oui' : 'Non'}</strong></div> : null}
                  {mission.departmentInfo ? <div><span>Département / service / type de cabinet</span><strong>{getDepartmentLabel(mission.departmentInfo)}</strong></div> : null}
                  {mission.teamInfo ? <div><span>Équipe sur place</span><strong>{mission.teamInfo}</strong></div> : null}
                  {mission.equipmentInfo ? <div><span>Matériel disponible</span><strong>{mission.equipmentInfo}</strong></div> : null}
                  {mission.practicalInfo ? <div><span>Accès</span><strong>{mission.practicalInfo}</strong></div> : null}
                  {mission.accommodationProvided !== undefined && mission.accommodationProvided !== null ? (
                    <div><span>Logement proposé</span><strong>{mission.accommodationProvided ? 'Oui' : 'Non'}</strong></div>
                  ) : null}
                  {mission.parkingAvailable !== undefined && mission.parkingAvailable !== null ? (
                    <div><span>Parking disponible</span><strong>{mission.parkingAvailable ? 'Oui' : 'Non'}</strong></div>
                  ) : null}
                </div>
              </Card>
            ) : null}
          </>
        ) : null}
      </div>
    </main>
  );
}
