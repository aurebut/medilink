/* eslint-disable @next/next/no-html-link-for-pages -- Returning to marketing intentionally loads its isolated root document. */
import { SlidersHorizontalIcon } from '@phosphor-icons/react/dist/ssr/SlidersHorizontal';
import { CursorClickIcon } from '@phosphor-icons/react/dist/ssr/CursorClick';
import { ChatsTeardropIcon } from '@phosphor-icons/react/dist/ssr/ChatsTeardrop';
import { ArrowDown, ArrowUpRight, Stethoscope } from 'lucide-react';
import { MelyBrand } from '@/components/MelyBrand';
import type { Metadata } from 'next';
import DemoForm from './DemoForm';
import './demo.css';

export const metadata: Metadata = {
  title: 'Demander une démo — Mely',
  description: 'Découvrez comment Mely simplifie vos remplacements médicaux. Demandez une présentation adaptée à votre activité.',
};

export default function DemoPage() {
  return <div className="demo-page">
    <header className="demo-nav">
      <a className="demo-logo" href="/" aria-label="Mely — Accueil"><MelyBrand /></a>
      <a className="demo-back" href="/">← <span>Retour à l’accueil</span></a>
    </header>
    <main className="demo-layout">
      <section className="demo-intro" aria-labelledby="demo-title">
        <p className="demo-eyebrow"><span /> DÉCOUVRONS MELY ENSEMBLE</p>
        <h1 id="demo-title">Vos remplacements,<br /><em>l’esprit plus libre.</em></h1>
        <p className="demo-lead">Et si l’on vous montrait comment simplifier votre quotidien ? Découvrez Mely à travers une démo adaptée à votre façon d’exercer.</p>
        <a className="demo-jump" href="#demande">Demander une démo <ArrowDown size={17} aria-hidden /></a>
        <ol className="demo-benefits">
          <li><span aria-hidden><SlidersHorizontalIcon weight="duotone" size={26} /></span><div><h2>Partons de vos besoins</h2><p>Votre activité, votre organisation, vos attentes.</p></div></li>
          <li><span aria-hidden><CursorClickIcon weight="duotone" size={26} /></span><div><h2>Découvrez votre futur quotidien</h2><p>Matching, échanges et suivi : un parcours concret, de bout en bout.</p></div></li>
          <li><span aria-hidden><ChatsTeardropIcon weight="duotone" size={26} /></span><div><h2>Prenez le temps d’échanger</h2><p>Posez vos questions et voyez ce qui vous correspond.</p></div></li>
        </ol>
        <div className="demo-note"><span aria-hidden="true"><Stethoscope /></span><p>Pour les médecins remplaçants,<br /><strong>les cabinets et les établissements de santé.</strong></p></div>
      </section>
      <section id="demande" tabIndex={-1} className="demo-card" aria-labelledby="demo-form-title">
        <p className="demo-card-kicker">FAISONS CONNAISSANCE</p>
        <h2 id="demo-form-title">Demander une démo</h2>
        <p className="demo-card-sub">Laissez-nous vos coordonnées. Notre équipe vous recontactera pour organiser votre présentation.</p>
        <DemoForm />
      </section>
    </main>
    <footer className="demo-footer"><span>Mely · Le remplacement médical, simplement.</span><a href="/">Découvrir la plateforme <ArrowUpRight size={15} aria-hidden="true" /></a></footer>
  </div>;
}
