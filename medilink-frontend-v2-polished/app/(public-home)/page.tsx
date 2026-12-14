import { pageMetadata } from '@/lib/seo';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowDown, ArrowRight, ArrowUpRight, Check, MapPin } from 'lucide-react';
import Navigation, { Logo, Profiles } from '../variante/Navigation';
import Process from '../variante/Process';
import Walkthrough from '../variante/Walkthrough';
import Questions from '../variante/Questions';
import PlatformSections from './PlatformSections';
import photo from '@/public/landing-assets/hero-medecin.png';
import sarah from '@/public/landing-assets/temoignage-sarah-bernard.png';
import claire from '@/public/landing-assets/temoignage-claire-martin.png';
import juliette from '@/public/landing-assets/temoignage-juliette-moreau.png';

export const metadata = pageMetadata("Remplacement médical pour médecins et cabinets", "Préparez vos remplacements en médecine générale avec Mely : disponibilités, conditions d’exercice et échanges entre médecins remplaçants et cabinets.", "/");

function MissionExample() {
  return (
    <a className="booking" href="#plateforme" aria-label="Exemple de remplacement confirmé. Découvrir Mely en pratique.">
      <span className="booking-info">
        <span className="date"><strong>14</strong>Sept.</span>
        <span>
          <strong>Cabinet des Tilleuls</strong>
          <span className="place"><MapPin />Paris 11ᵉ <span>·</span> 5 jours</span>
        </span>
      </span>
      <span className="booking-status">
        <Check /> Remplacement confirmé <ArrowUpRight />
      </span>
    </a>
  );
}

export default function Page() {
  return (
    <>
      <Navigation home="/" />
      <main id="main-content">
        <section className="cover-story" aria-labelledby="headline">
          <Image className="consultation" src={photo} alt="Une médecin généraliste échange avec une patiente dans son cabinet" sizes="(max-width: 600px) 200vw, 1217px" priority />
          <div className="wrap cover-content">
            <div className="headline">
              <p className="label">Médecine générale</p>
              <h1 id="headline">Le remplacement<br /> médical, <em>simplifié.</em></h1>
              <p className="lead">Mely réunit médecins remplaçants et cabinets pour trouver, préparer et suivre chaque remplacement au même endroit.</p>
              <div className="actions"><Profiles /></div>
              <div className="contributors">
                <div>{[sarah, claire, juliette].map(person => <Image key={person.src} src={person} width={36} height={36} alt="" />)}</div>
                Conçu avec des médecins généralistes
              </div>
            </div>
            <MissionExample />
          </div>
          <div className="wrap explore">
            <a href="#fonctionnement"><ArrowDown />Découvrir la plateforme</a>
          </div>
        </section>
        <div id="matching"><Process /></div>
        <section className="tour" id="plateforme" aria-label="Mely en pratique">
          <PlatformSections />
          <Walkthrough id="mobile-tour" initialPreview="mission" />
        </section>
        <Questions />
        <section className="invitation">
          <svg viewBox="0 0 1200 480" fill="none" aria-hidden="true">
            {Array.from({ length: 44 }, (_, i) =>
              <path key={i} d={`M-20 ${290 + i * 6} C340 ${450 - i * 9} 620 ${730 - i * 15} 850 ${245 + i} S1110 ${84 + i * 11} 1250 ${90 + i * 6}`} />
            )}
          </svg>
          <div className="wrap">
            <h2>Préparons votre prochain <em>remplacement.</em></h2>
            <a className="button primary" href="/demo">Demander une démo <ArrowRight /></a>
          </div>
        </section>
      </main>
      <footer>
        <div className="wrap">
          <Logo home="/" />
          <a href="/remplacement-medical">Médecin remplaçant</a>
          <a href="/trouver-medecin-remplacant">Cabinet / médecin installé</a>
          <a href="/tarifs">Tarifs</a>
          <Link href="/guides">Guides pratiques</Link>
          <span>© 2026 Mely</span>
        </div>
      </footer>
    </>
  );
}
