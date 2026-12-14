import Image from 'next/image';
import Link from 'next/link';
import { Activity, ArrowRight, CalendarCheck2 } from 'lucide-react';
import Navigation, { Logo, Profiles } from './Navigation';
import Questions from './Questions';
import Process from './Process';
import Walkthrough from './Walkthrough';
import photo from './passation.webp';
import sarah from '@/public/landing-assets/temoignage-sarah-bernard.png';
import claire from '@/public/landing-assets/temoignage-claire-martin.png';
import juliette from '@/public/landing-assets/temoignage-juliette-moreau.png';

function Waves() {
  return (
    <svg className="waves" viewBox="0 0 1200 500" fill="none" aria-hidden="true">
      {Array.from({ length: 24 }, (_, i) =>
        <path key={i} d={`M-20 ${290 + i * 8} C365 ${480 - i * 12} 460 ${665 - i * 11} 760 ${248 + i * 6} S1140 ${100 + i * 7} 1250 ${104 + i * 9}`} />
      )}
    </svg>
  );
}

export default function Page() {
  return (
    <>
      <Navigation />
      <main>
        <section className="hero">
          <Waves />
          <div className="wrap intro">
            <div>
              <p className="label"><Activity aria-hidden="true" />Médecine générale</p>
              <h1>Le remplacement<br /> médical, <em>simplifié.</em></h1>
              <p className="lead">MédiLink réunit médecins remplaçants et cabinets pour trouver, organiser et suivre chaque remplacement au même endroit.</p>
              <div className="actions"><Profiles /></div>
              <div className="contributors">
                <div>{[sarah, claire, juliette].map(person => <Image key={person.src} src={person} width={40} height={40} alt="" />)}</div>
                Conçu avec des médecins généralistes
              </div>
            </div>
            <div className="visual">
              <Image className="photo" src={photo} alt="Deux médecins échangent au cabinet autour d’une tablette" unoptimized priority />
              <div className="notice" aria-hidden="true">
                <span><CalendarCheck2 /></span>
                <div><strong>Remplacement confirmé</strong>Du 12 au 16 mai · Lyon</div>
              </div>
            </div>
          </div>
        </section>
        <Process />
        <Walkthrough />
        <section className="demo">
          <Waves />
          <div className="wrap">
            <h2>Préparons votre prochain remplacement.</h2>
            <a className="button primary" href="/demo">Demander une démo <ArrowRight /></a>
          </div>
        </section>
        <Questions />
      </main>
      <footer>
        <div className="wrap">
          <Logo />
          <a href="/remplacement-medical">Médecin remplaçant</a>
          <a href="/trouver-medecin-remplacant">Cabinet / médecin installé</a>
          <a href="/tarifs">Tarifs</a>
          <Link href="/guides">Guides pratiques</Link>
          <span>© 2026 MédiLink</span>
        </div>
      </footer>
    </>
  );
}
