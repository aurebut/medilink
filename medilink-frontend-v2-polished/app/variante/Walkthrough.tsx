'use client';

import { useState } from 'react';
import { BatteryFull, ChevronDown, FileText, MessagesSquare, Route, Signal, Wifi } from 'lucide-react';
import './phone.css';
import conversation from '@/public/landing-assets/walkthrough/manifest.json';
import captures from '@/public/landing-assets/interface/manifest.json';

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
];

export default function Walkthrough({ initialPreview = 'messages' }: { initialPreview?: 'messages' | 'mission' }) {
  const [active, setActive] = useState(() => steps.findIndex(step => step.image === initialPreview));
  return (
    <section className="wrap flow" id="plateforme" aria-labelledby="platform-title">
      <p className="label">La plateforme</p>
      <h2 id="platform-title">MédiLink <em>en pratique.</em></h2>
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
          const desktop = captures.assets.find(asset => asset.name === image && asset.device === 'desktop')!;
          const mobileAssets = image === 'messages' ? conversation : captures;
          const mobile = mobileAssets.assets.find(asset => asset.name === image && asset.device === 'mobile')!;
          const path = '/landing-assets/interface/' + image;
          const mobilePath = image === 'messages' ? '/landing-assets/walkthrough/messages' : path;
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
                  <div className="handset">
                    <div className="phone-screen">
                      <div className="phone-status" aria-hidden="true">
                        9:41
                        <span><Signal /><Wifi /><BatteryFull /></span>
                      </div>
                      <div className="phone-content" {...(image === 'documents' && {
                        tabIndex: 0, role: 'region', 'aria-label': 'Aperçu des documents du remplacement',
                      })}>
                        <picture>
                          <source media="(max-width: 600px)" srcSet={mobilePath + '-mobile.webp 1x, ' + mobilePath + '-mobile@2x.webp 2x'} width={mobile.width} height={mobile.height} />
                          <img width={desktop.width} height={desktop.height} src={path + '-desktop.webp'} srcSet={path + '-desktop.webp 1x, ' + path + '-desktop@2x.webp 2x'} alt={alt} loading="lazy" />
                        </picture>
                      </div>
                    </div>
                  </div>
                  {image === 'documents' && <span className="phone-hint">Faites défiler le dossier dans l’écran.</span>}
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
