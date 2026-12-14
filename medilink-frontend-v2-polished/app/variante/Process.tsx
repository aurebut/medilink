import { LandingProcess } from '@/components/marketing/LandingProcess';
import { processIllustrations } from '@/content/landing-process-art';
import '../(public-home)/process-art.css';
import './process.css';

const stages = [
  {
    key: 'criteria',
    label: 'Matchez',
    title: 'Trouvez le bon accord.',
    text: 'MédiLink rapproche les médecins et les cabinets selon leurs dates, leur secteur et leurs conditions d’exercice.',
    detail: 'Échangez ensuite sur le rythme des consultations et la rétrocession avant de confirmer le remplacement.',
  },
  {
    key: 'matching',
    label: 'Pilotez',
    title: 'Passez le relais.',
    text: 'Réunissez le contrat et les justificatifs, puis partagez les informations pratiques du cabinet.',
    detail: 'Une question sur le logiciel ou les horaires ? Contactez votre confrère dans la conversation du remplacement.',
  },
  {
    key: 'report',
    label: 'Concluez',
    title: 'Faites le point ensemble.',
    text: 'À la fin du remplacement, confirmez les dates réalisées et vérifiez le montant de la rétrocession.',
    detail: 'Une fois le règlement effectué, consignez-le dans le dossier pour en garder une trace commune.',
  },
] as const;

export default function Process() {
  return (
    <section className="wrap flow ml-process" id="fonctionnement" aria-labelledby="process">
      <p className="label">Comment ça marche</p>
      <h2 id="process">Un seul espace, <em>à chaque étape.</em></h2>
      <div className="ml-process-nav ml-process-tabs" role="tablist" aria-label="Les étapes du remplacement">
        {stages.map(({ key, label }, index) => (
          <button key={key} role="tab" id={`ml-tab-${key}`} aria-controls={`ml-panel-${key}`}
            aria-selected={index === 0} tabIndex={index === 0 ? 0 : -1}>
            <span className="ml-tab-fill" aria-hidden="true" />
            <span className="number" aria-hidden="true">0{index + 1}</span>
            <span>{label}</span>
          </button>
        ))}
      </div>
      {stages.map(({ key, title, text, detail }, index) => (
        <div key={key} role="tabpanel" className="ml-process-panel" id={`ml-panel-${key}`}
          aria-labelledby={`ml-tab-${key}`} hidden={index !== 0} tabIndex={0}>
          <div className="story">
            <h3>{title}</h3>
            <p>{text}</p>
            <p>{detail}</p>
          </div>
          {/* Static SVG scenes authored in the repository and driven by LandingProcess. */}
          <div className="scene" dangerouslySetInnerHTML={{ __html: processIllustrations[key] }} />
        </div>
      ))}
      <LandingProcess />
    </section>
  );
}
