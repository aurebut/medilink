import { MatchArt } from '@/components/marketing/EditorialArt';
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/ssr/MagnifyingGlass';
import { ChatCircleTextIcon } from '@phosphor-icons/react/dist/ssr/ChatCircleText';
import { FilesIcon } from '@phosphor-icons/react/dist/ssr/Files';
import { CalendarCheckIcon } from '@phosphor-icons/react/dist/ssr/CalendarCheck';
import { WalletIcon } from '@phosphor-icons/react/dist/ssr/Wallet';
import { ClipboardTextIcon } from '@phosphor-icons/react/dist/ssr/ClipboardText';
import { UsersThreeIcon } from '@phosphor-icons/react/dist/ssr/UsersThree';
import { ChatsTeardropIcon } from '@phosphor-icons/react/dist/ssr/ChatsTeardrop';
import { SignatureIcon } from '@phosphor-icons/react/dist/ssr/Signature';
import { CurrencyEurIcon } from '@phosphor-icons/react/dist/ssr/CurrencyEur';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { pageMetadata } from '@/lib/seo';
import '../../(public-home)/blue-editorial.css';
import './pricing.css';

export const metadata = pageMetadata(
  'Tarifs : gratuit, à la réussite ou matchs illimités',
  'Gratuit pour les remplaçants. Médecins remplacés et cabinets : 39,99 € par match réussi ou 99 €/mois pour des matchs illimités. Découvrez les fonctionnalités incluses.',
  '/tarifs',
);

type Feature = [typeof MagnifyingGlassIcon, string, string];

const candidateFeatures: Feature[] = [
  [MagnifyingGlassIcon, 'Des missions selon vos critères', 'Affinez par ville, dates, logiciel ou rétrocession.'],
  [ChatCircleTextIcon, 'Candidatures et messagerie', 'Postulez et échangez avec le cabinet sur les conditions de la mission.'],
  [FilesIcon, 'Un dossier documentaire partagé', 'Retrouvez le contrat à relire, vos justificatifs et les pièces de la mission.'],
  [CalendarCheckIcon, 'Votre agenda et vos missions', 'Visualisez vos remplacements et suivez leurs étapes clés.'],
  [WalletIcon, 'Le suivi de la rétrocession', 'Consultez les montants déclarés et le suivi du règlement.'],
];

const establishmentFeatures: Feature[] = [
  [ClipboardTextIcon, 'Vos annonces de remplacement', 'Présentez le cabinet, les dates et les conditions d’exercice.'],
  [UsersThreeIcon, 'Des candidatures à comparer', 'Consultez les profils et les critères de compatibilité expliqués.'],
  [ChatsTeardropIcon, 'Une messagerie par mission', 'Convenez des conditions et préparez l’arrivée du remplaçant.'],
  [SignatureIcon, 'Les documents au même endroit', 'Préparez contrat et courrier à l’Ordre, puis partagez les pièces utiles.'],
  [CurrencyEurIcon, 'Du calendrier à la rétrocession', 'Suivez la mission, calculez la rétrocession et consignez le règlement.'],
];

function Features({ items }: { items: Feature[] }) {
  return <ul className="pricing-features">{items.map(([Icon, title, detail]) =>
    <li key={title}><Icon weight="duotone" aria-hidden="true" /><div><strong>{title}</strong><span>{detail}</span></div></li>
  )}</ul>;
}

export default function PricingPage() {
  return <main id="main-content" className="pricing-main">
    <header className="pricing-intro">
      <div>
        <p className="pricing-eyebrow">Les tarifs Mely</p>
        <h1>Le bon match.<br /><em>Le juste prix.</em></h1>
        <p>Gratuit pour les remplaçants.<br />Deux formules pour les médecins remplacés.</p>
        <div className="pricing-jumps" role="group" aria-label="Aller aux tarifs">
          <a href="#remplacant">Remplaçant <ArrowDown size={15} aria-hidden /></a>
          <a href="#remplace">Remplacé <ArrowDown size={15} aria-hidden /></a>
        </div>
      </div>
      <MatchArt />
    </header>

    <section id="remplacant" className="pricing-category pricing-category--candidate" aria-labelledby="pricing-candidate-title">
      <header className="pricing-category-heading">
        <h2 id="pricing-candidate-title">Médecin <span className="pricing-title-accent">remplaçant</span></h2>
      </header>
      <div className="pricing-candidate-body">
        <div className="pricing-free-offer">
          <span className="pricing-badge">Gratuit</span>
          <p className="pricing-amount"><span>0</span><span className="pricing-currency">€</span></p>
          <p className="pricing-condition">Aucun frais pour les remplaçants.</p>
          <a className="btn pricing-button pricing-button--outline" href="/register?type=candidate">Créer mon profil gratuit<ArrowUpRight aria-hidden="true" /></a>
        </div>
        <Features items={candidateFeatures} />
      </div>
    </section>

    <section id="remplace" className="pricing-category pricing-category--establishment" aria-labelledby="pricing-establishment-title">
      <header className="pricing-category-heading">
        <h2 id="pricing-establishment-title">Médecin <span className="pricing-title-accent">remplacé</span></h2>
        <p>Un besoin ponctuel ou des remplacements toute l’année : choisissez votre formule.</p>
      </header>
      <div className="pricing-establishment-body">
        <div className="pricing-plans">
          <article className="pricing-plan" aria-labelledby="pricing-success-title">
            <p className="pricing-plan-kicker">Pour un besoin ponctuel</p>
            <h3 id="pricing-success-title">À la réussite</h3>
            <p className="pricing-amount"><span>39,99</span><span className="pricing-currency">€</span></p>
            <p className="pricing-condition">Par mission, uniquement si le match aboutit.</p>
            <a className="btn pricing-button pricing-button--outline" href="/register?type=establishment">Trouver un remplaçant<ArrowUpRight aria-hidden="true" /></a>
          </article>
          <article className="pricing-plan pricing-plan--unlimited" aria-labelledby="pricing-unlimited-title">
            <p className="pricing-plan-kicker">Pour des besoins réguliers</p>
            <h3 id="pricing-unlimited-title">Abonnement illimité</h3>
            <p className="pricing-amount"><span>99</span><span className="pricing-currency">€<span className="pricing-period">/mois</span></span></p>
            <p className="pricing-condition"><strong>Matchs illimités inclus dans l’abonnement.</strong></p>
            <a className="btn btn-primary pricing-button" href="/demo">Découvrir l’abonnement<ArrowUpRight aria-hidden="true" /></a>
          </article>
        </div>
        <div className="pricing-shared-features">
          <h3>Inclus dans les deux formules</h3>
          <Features items={establishmentFeatures} />
        </div>
      </div>
    </section>

    <p className="pricing-note">Un match réussi, c’est un remplaçant trouvé pour votre mission.<br />Les frais Mely sont distincts de la rétrocession versée au médecin.</p>
    <p className="pricing-help">Envie de découvrir la plateforme ? <a href="/demo">Demander une démo <ArrowUpRight aria-hidden="true" /></a></p>
  </main>;
}
