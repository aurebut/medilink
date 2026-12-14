import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, CalendarCheck2, Plus } from 'lucide-react';
import Navigation, { Logo, Profiles } from './Navigation';
import Process from './Process';
import Walkthrough from './Walkthrough';
import photo from './passation.webp';
import sarah from '@/public/landing-assets/temoignage-sarah-bernard.png';
import claire from '@/public/landing-assets/temoignage-claire-martin.png';
import juliette from '@/public/landing-assets/temoignage-juliette-moreau.png';

const questions = [
  ['Comment les missions sont-elles proposées ?', 'MédiLink compare les dates, les créneaux, la zone de déplacement et les conditions d’exercice renseignées. Vous pouvez ensuite discuter des points à préciser avant de vous engager.'],
  ['Quelles informations le cabinet doit-il renseigner ?', 'Indiquez les dates, les horaires, le lieu et la rétrocession proposée. Précisez aussi les particularités du cabinet, comme le logiciel utilisé, la patientèle ou les actes à prévoir.'],
  ['Comment confirmer un remplacement ?', 'Après vos échanges, le cabinet envoie une proposition finale qui précise les dates, les horaires et les conditions financières. Le remplaçant la vérifie avant de l’accepter.'],
  ['Que reste-t-il dans le dossier après la mission ?', 'Vous retrouvez les conditions convenues, les échanges et les documents partagés. Vous pouvez aussi suivre la validation de la fin de mission et le règlement de la rétrocession.'],
];

export default function Page() {
  return (
    <>
      <Navigation />
      <main>
        <section className="hero">
          <svg className="waves" viewBox="0 0 1100 460" fill="none" aria-hidden="true">
            {Array.from({ length: 19 }, (_, i) =>
              <path key={i} d={`M0 ${480+i*5} C320 ${525-i*13} 630 ${500+i*10} 1100 ${10+i*13}`} />
            )}
          </svg>
          <div className="wrap intro">
            <div>
              <p className="label">Médecine générale</p>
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
          <div className="wrap">
            <h2>Découvrez MédiLink en pratique.</h2>
            <a className="button primary" href="/demo">Demander une démo <ArrowRight /></a>
          </div>
        </section>
        <section className="wrap faq" id="faq">
          <h2>Questions fréquentes</h2>
          <div>
            {questions.map(([question, answer]) => (
              <details key={question}>
                <summary>{question}<Plus /></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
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
