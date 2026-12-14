'use client';
import Link from 'next/link';

import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, Hospital, Menu, Stethoscope, X } from 'lucide-react';

type NavigationProps = { home?: string };

export function Logo({ home = '/variante' }: NavigationProps) {
  return (
    <a className="logo" href={home} aria-label="MédiLink — Accueil">
      <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <path d="M13 13V7a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v5c-10 1-8 15-19 15H7a6 6 0 0 1-6-6v-2a6 6 0 0 1 6-6z" fill="currentColor" />
        <path d="M27 27v6a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6v-5c10-1 8-15 19-15h1a6 6 0 0 1 6 6v2a6 6 0 0 1-6 6z" fill="#5996ed" />
      </svg>
      <span>MédiLink</span>
    </a>
  );
}

export function Profiles() {
  return (
    <>
      <a className="button primary" href="/remplacement-medical"><Stethoscope />Je suis remplaçant</a>
      <a className="button secondary" href="/trouver-medecin-remplacant"><Hospital />Je cherche un remplaçant</a>
    </>
  );
}

export default function Navigation({ home }: NavigationProps) {
  const [open, setOpen] = useState(false);
  const [profiles, setProfiles] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const dropdown = useRef<HTMLButtonElement>(null);

  function close() {
    setOpen(false);
    setProfiles(false);
  }

  useEffect(() => {
    function dismiss(event: Event) {
      if (!bar.current?.contains(event.target as Node)) close();
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, []);

  return (
    <header ref={bar} onKeyDown={event => {
      if (event.key === 'Escape') {
        (open ? toggle : dropdown).current?.focus();
        close();
      }
    }}>
      <div className="wrap bar">
        <Logo home={home} />
        <a className="mobile-demo button primary" href="/demo" aria-label="Demander une démo">
          <span>Demander une démo</span><span>Démo <ArrowUpRight /></span>
        </a>
        <button className="toggle" ref={toggle} aria-controls="navigation" aria-expanded={open}
          aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'} onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
        <nav id="navigation" aria-label="Navigation principale" className={open ? 'open' : ''}
          onClick={event => { if ((event.target as Element).closest('a')) close(); }}>
          <div className="audience" onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) setProfiles(false);
          }}>
            <button ref={dropdown} aria-controls="profiles" aria-expanded={profiles} onClick={() => setProfiles(!profiles)}>
              Pour qui ? <ChevronDown size={16} />
            </button>
            <div id="profiles" hidden={!profiles}><Profiles /></div>
          </div>
          <a href="#fonctionnement">Comment ça marche</a>
          <a href="/tarifs">Tarifs</a>
          <Link href="/guides">Guides pratiques</Link>
          <a className="login" href="/login">Se connecter</a>
          <a className="button primary" href="/demo">Demander une démo <ArrowUpRight /></a>
        </nav>
      </div>
    </header>
  );
}
