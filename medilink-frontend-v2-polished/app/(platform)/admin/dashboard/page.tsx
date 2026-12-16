'use client';

import { UsersThreeIcon } from '@phosphor-icons/react/dist/ssr/UsersThree';
import { FilesIcon } from '@phosphor-icons/react/dist/ssr/Files';
import { HospitalIcon } from '@phosphor-icons/react/dist/ssr/Hospital';
import { FirstAidKitIcon } from '@phosphor-icons/react/dist/ssr/FirstAidKit';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { Document, Establishment, Mission, CurrentUser } from '@/lib/types';
import { useAutoRefresh } from '@/lib/use-auto-refresh';
import { LinkButton, LoadingCard, PageHeader, StatCard } from '@/components/ui';

export default function AdminDashboardPage() {
  const [counts, setCounts] = useState({ users: 0, documents: 0, establishments: 0, missions: 0 });
  const [loading, setLoading] = useState(true);

  async function load(options: { reload?: boolean } = {}) {
    const read = options.reload ? api.reload : api.get;
    const [u, d, e, m] = await Promise.all([
      read<CurrentUser[]>('/admin/users'),
      read<Document[]>('/admin/documents?status=PENDING_VERIFICATION'),
      read<Establishment[]>('/admin/establishments'),
      read<Mission[]>('/admin/missions'),
    ]);
    setCounts({ users: u.length, documents: d.length, establishments: e.length, missions: m.length });
  }

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  useAutoRefresh(() => load({ reload: true }), { enabled: !loading });

  if (loading) return <LoadingCard />;

  return (
    <>
      <PageHeader title={<>Admin <em>Mely</em></>} description="Back-office de pilotage de la plateforme." />
      <div className="grid-3">
        <StatCard icon={<UsersThreeIcon size={36} weight="duotone" aria-hidden />} label="Utilisateurs" value={counts.users} action={<LinkButton variant="secondary" href="/admin/users">Voir</LinkButton>} />
        <StatCard icon={<FilesIcon size={36} weight="duotone" aria-hidden />} label="Documents à vérifier" value={counts.documents} action={<LinkButton variant="secondary" href="/admin/documents">Vérifier</LinkButton>} />
        <StatCard icon={<HospitalIcon size={36} weight="duotone" aria-hidden />} label="Établissements" value={counts.establishments} action={<LinkButton variant="secondary" href="/admin/establishments">Voir</LinkButton>} />
        <StatCard icon={<FirstAidKitIcon size={36} weight="duotone" aria-hidden />} label="Missions" value={counts.missions} action={<LinkButton variant="secondary" href="/admin/missions">Voir</LinkButton>} />
      </div>
    </>
  );
}
