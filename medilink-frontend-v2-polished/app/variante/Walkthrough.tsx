'use client';

import { useState } from 'react';
import { ChevronDown, FileText, MessagesSquare, Route } from 'lucide-react';
import captures from '@/public/landing-assets/interface/manifest.json';

const steps = [
  {
    image: 'messages', icon: MessagesSquare, title: 'Préparer le remplacement',
    text: 'Comparez vos disponibilités et vos conditions d’exercice. Dès la candidature, échangez directement sur les horaires, le logiciel du cabinet et la rétrocession.',
    alt: 'Discussion entre les deux médecins au sujet des conditions du remplacement',
  },
  {
    image: 'documents', icon: FileText, title: 'Réunir les documents',
    text: 'Préparez le contrat à partir des conditions convenues, ajoutez la version signée et partagez les justificatifs dans le dossier du remplacement.',
    alt: 'Pièces du dossier du remplacement et état de chaque document',
  },
  {
    image: 'mission', icon: Route, title: 'Suivre la mission',
    text: 'Retrouvez les consignes du cabinet et les coordonnées utiles. À la fin de la mission, validez ensemble les dates réalisées et suivez le règlement de la rétrocession.',
    alt: 'Étapes de la mission, de la confirmation au règlement',
  },
];

export default function Walkthrough({ initialPreview = 'messages' }: { initialPreview?: 'messages' | 'mission' }) {
  const [active, setActive] = useState(() => steps.findIndex(step => step.image === initialPreview));
  return (
    <section className="wrap flow" id="plateforme" aria-labelledby="platform-title">
      <p className="label">La plateforme</p>
      <h2 id="platform-title">MédiLink <em>en pratique.</em></h2>
      <div className="steps">
        {steps.map(({ icon: Icon, image, title, text, alt }, index) => {
          const selected = index === active;
          const desktop = captures.assets.find(asset => asset.name === image && asset.device === 'desktop')!;
          const mobile = captures.assets.find(asset => asset.name === image && asset.device === 'mobile')!;
          const path = '/landing-assets/interface/' + image;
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
                <figure>
                  <picture>
                    <source media="(max-width: 600px)" srcSet={path + '-mobile.webp 1x, ' + path + '-mobile@2x.webp 2x'} width={mobile.width} height={mobile.height} />
                    <img width={desktop.width} height={desktop.height} src={path + '-desktop.webp'} srcSet={path + '-desktop.webp 1x, ' + path + '-desktop@2x.webp 2x'} alt={alt} loading="lazy" />
                  </picture>
                  <figcaption>Aperçu de MédiLink · Données fictives</figcaption>
                </figure>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
