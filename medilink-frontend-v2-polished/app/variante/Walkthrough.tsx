'use client';

import { useState } from 'react';
import { ChevronDown, FileText, MessagesSquare, Route } from 'lucide-react';
import PlatformPreview from './PlatformPreview';

const steps = [
  {
    image: 'messages', label: 'Messages', icon: MessagesSquare, title: 'Préparer le remplacement',
    text: 'Comparez vos disponibilités et vos conditions d’exercice. Dès la candidature, échangez directement sur les horaires, le logiciel du cabinet et la rétrocession.',
    alt: 'Discussion entre les deux médecins au sujet des conditions du remplacement',
  },
  {
    image: 'documents', label: 'Documents', icon: FileText, title: 'Réunir les documents',
    text: 'Préparez le contrat à partir des conditions convenues, ajoutez la version signée et partagez les justificatifs dans le dossier du remplacement.',
    alt: 'Pièces du dossier du remplacement et état de chaque document',
  },
  {
    image: 'mission', label: 'Suivi', icon: Route, title: 'Suivre la mission',
    text: 'Retrouvez les consignes du cabinet et les coordonnées utiles. À la fin de la mission, validez ensemble les dates réalisées et suivez le règlement de la rétrocession.',
    alt: 'Étapes de la mission, de la confirmation au règlement',
  },
] as const;

export default function Walkthrough() {
  const [active, setActive] = useState(0);
  return (
    <section className="wrap flow" id="plateforme" aria-labelledby="platform-title">
      <p className="label">La plateforme</p>
      <h2 id="platform-title">Mely <em>en pratique.</em></h2>
      <div className="phone-switch" role="group" aria-label="Écrans de la plateforme">
        {steps.map(({ image, label }, index) => (
          <button key={image} aria-pressed={index === active} aria-controls={image} onClick={() => setActive(index)}>
            {label}
          </button>
        ))}
      </div>
      <div className="steps">
        {steps.map(({ icon: Icon, image, title, text, alt }, index) => {
          const selected = index === active;
          return (
            <div className="step" key={image}>
              <h3>
                <button aria-expanded={selected} aria-disabled={selected} aria-controls={image} onClick={event => {
                  const button = event.currentTarget;
                  if (selected) return;
                  setActive(index);
                  if (window.matchMedia('(max-width: 850px)').matches) {
                    requestAnimationFrame(() => button.scrollIntoView({ block: 'start' }));
                  }
                }}>
                  <Icon />{title}<ChevronDown />
                </button>
              </h3>
              <div id={image} hidden={!selected}>
                <p>{text}</p>
                <PlatformPreview name={image} alt={alt} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
