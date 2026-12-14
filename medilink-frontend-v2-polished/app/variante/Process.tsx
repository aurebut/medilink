import { Scenes } from './Scenes';
import { ScenePlayer } from './ScenePlayer';
import './scenes.css';
import './process.css';

const stages = [
  {
    key: 'criteria',
    label: 'Matchez',
    title: 'Trouvez le bon accord.',
    intro: 'Mely vérifie les critères indispensables, puis classe les missions selon vos préférences.',
    text: <><strong>Remplaçant</strong> · Indiquez vos zones de déplacement, vos créneaux, les logiciels connus et les actes acceptés.</>,
    detail: <><strong>Cabinet</strong> · Précisez les dates, les horaires, le niveau requis, la patientèle et la rétrocession proposée.</>,
  },
  {
    key: 'matching',
    label: 'Pilotez',
    title: 'Passez le relais.',
    intro: null,
    text: <>Partagez le <strong>contrat</strong> et les justificatifs entre médecins. Selon votre situation, joignez la licence ou l’autorisation requise et transmettez le dossier à l’Ordre.</>,
    detail: <>Avant l’arrivée, précisez les accès, les horaires et les contacts utiles. Pendant la mission, gardez le lien par <strong>messagerie</strong>.</>,
  },
  {
    key: 'report',
    label: 'Concluez',
    title: 'Faites le point ensemble.',
    intro: null,
    text: <>Confirmez les jours travaillés et vérifiez la <strong>rétrocession</strong> à partir des honoraires déclarés et du taux convenu.</>,
    detail: <>Une fois le versement effectué par le cabinet, enregistrez le règlement. Pour le <strong>bilan de mission</strong>, faites le point sur les consultations et les transmissions.</>,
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
      {stages.map(({ key, title, intro, text, detail }, index) => (
        <div key={key} role="tabpanel" className="ml-process-panel" id={`ml-panel-${key}`}
          aria-labelledby={`ml-tab-${key}`} hidden={index !== 0} tabIndex={0}>
          <div className="story">
            <h3>{title}</h3>
            {intro && <p>{intro}</p>}
            <p>{text}</p>
            <p>{detail}</p>
          </div>
          <Scenes stage={key} />
        </div>
      ))}
      <ScenePlayer />
    </section>
  );
}
