import Image from 'next/image';
import { BadgeCheck, CalendarDays, Check, ChevronRight, Clock3, FileText, FolderOpen, Laptop, MapPin, ParkingCircle, Pause, Play, Stethoscope } from 'lucide-react';
import sarah from '@/public/landing-assets/people/sarah-bernard.webp';
import thomas from '@/public/landing-assets/people/thomas-martin.webp';
import practice from '@/public/landing-assets/people/cabinet-des-tilleuls.webp';

function Portrait({ holder = false }) {
  return <Image className="portrait" src={holder ? thomas : sarah} alt="" width={100} height={100} />;
}

function AreaMap() {
  const route = 'M130 271 C198 269 185 183 271 202 S369 123 458 137';
  return (
    <div className="area-map" data-frame="Secteur" data-duration="7000">
      <svg viewBox="0 0 600 500" fill="none" aria-hidden="true">
        <defs>
          <pattern id="district" width="146" height="114" patternUnits="userSpaceOnUse" patternTransform="rotate(-23)">
            <rect width="146" height="114" fill="#ecf2f9" />
            <path d="M0 0H146V114H0ZM48 0V70H146M0 38H48M92 70V114M109 0V70" stroke="white" strokeWidth="6" />
            <path d="M4 5H43V33H4zM53 5H104V64H53zM5 45H40V108H5z" fill="#e1eaf5" />
          </pattern>
          <pattern id="blocks" width="104" height="76" patternUnits="userSpaceOnUse" patternTransform="rotate(19)">
            <rect width="104" height="76" fill="#e8eff8" />
            <path d="M0 0H104V76H0ZM43 0V76M43 40H104" stroke="white" strokeWidth="5" />
          </pattern>
        </defs>
        <rect width="600" height="500" fill="url(#district)" />
        <path d="M316 -10Q232 106 321 223T315 510H610V-10Z" fill="url(#blocks)" />
        <path d="M358 0L337 62Q314 119 380 141L422 14ZM-8 177L83 138L108 194L-8 244ZM552 278L620 300V410L526 369Z" fill="#c6e7dc" />
        <path d="M343 -30C190 142 449 262 295 531" stroke="white" strokeWidth="57" />
        <path d="M343 -30C190 142 449 262 295 531" stroke="#abd3fa" strokeWidth="42" />
        <path d="M-20 99L194 10M107 -10L209 217L163 374M-10 347L253 239L433 184L624 246M408 520L559 -10M134 -5L207 53L413 121L456 -10" stroke="white" strokeWidth="12" />
        <path d="M-8 402Q199 278 343 300L618 393M14 -10L104 206L4 250" stroke="white" strokeWidth="8" />
        <path d={route} stroke="white" strokeWidth="10" />
        <path d={route} stroke="#2166d5" strokeWidth="4" strokeDasharray="2 10" strokeLinecap="round" />
        <path d={route} data-draw="" pathLength="1" stroke="#2166d5" strokeWidth="4" strokeDasharray="1" strokeLinecap="round" />
      </svg>
      <div className="pin doctor-pin"><Portrait /><b>Dr Bernard</b></div>
      <div className="pin office-pin"><Image className="portrait" src={practice} alt="" width={100} height={100} /><b>Cabinet des Tilleuls</b></div>
      <div data-rise="2800" className="map-date"><CalendarDays />12 – 16 mai <span>·</span> Lyon 6ᵉ</div>
    </div>
  );
}

function Details({ brief = false }) {
  const rows = brief ? [
    [Clock3, 'Consultations', '8 h 30 – 18 h'],
    [Laptop, 'Logiciel', 'Doctolib'],
    [ParkingCircle, 'Stationnement', 'Sur place'],
  ] as const : [
    [CalendarDays, 'Dates', '12 – 16 mai'],
    [MapPin, 'Secteur', 'Lyon 6ᵉ'],
    [Stethoscope, 'Activité', 'Médecine générale'],
  ] as const;
  return (
    <div data-frame={brief ? 'Infos pratiques' : 'Critères'} data-duration={brief ? 10200 : 6900}>
      <div className="sheet">
        <div className="sheet-heading">
          <Image src={practice} alt="" width={100} height={100} />
          <div>{brief ? 'Infos pratiques' : 'Critères en commun'}<small>Cabinet des Tilleuls</small></div>
        </div>
        {rows.map(([Icon, name, value], i) => (
          <div key={name} data-rise={600 + i * 800} className="fact">
            <Icon />{name}<strong>{value}</strong>
            {!brief && <span className="tick" data-pop={1500 + i * 850}><Check /></span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function Conversation({ during = false }) {
  return (
    <div data-frame={during ? 'Pendant la mission' : 'Accord'} data-duration={during ? 11700 : 8100}>
      <div className="exchange">
        <div data-rise="0" className="bubble">
          <Portrait holder />
          <div><b>Dr Martin</b>{during ? 'Tout se passe bien au cabinet ?' : 'On part sur une rétrocession de 70 % ?'}</div>
        </div>
        <div className="typing" data-until={during ? 3800 : 2800}><i /><i /><i /></div>
        <div data-rise={during ? 3800 : 2800} className="bubble reply">
          <Portrait />
          <div><b>Dr Bernard</b>{during ? 'Oui, merci ! On fait le point après les consultations ?' : 'Parfait pour moi, à lundi !'}</div>
        </div>
        <div data-rise={during ? 7400 : 5200} className="resolution">
          {during ? <><Clock3 />Point prévu à 18 h</> : <><BadgeCheck />Remplacement confirmé</>}
        </div>
      </div>
    </div>
  );
}

function Documents() {
  return (
    <div data-frame="Documents" data-duration="11900">
      <div className="folder">
        {['Contrat de remplacement', 'Attestation', 'Licence de remplacement'].map((name, i) => (
          <div key={name} className="paper" data-file={i}>
            <FileText />{name}<span className="tick" data-pop={1050 + i * 2700}><Check /></span>
          </div>
        ))}
        <div className="cover">
          <FolderOpen />Dossier partagé
          <div><Portrait holder /><Portrait /></div>
        </div>
      </div>
    </div>
  );
}

function Payment() {
  return (
    <div data-frame="Rétrocession" data-duration="9400">
      <div className="sheet receipt">
        <div>Honoraires déclarés <strong>2 000 €</strong></div>
        <div>Taux convenu <strong>70 %</strong></div>
        <div className="gauge"><span /></div>
        <div className="amount" data-rise="2100">Rétrocession <strong>1 400 €</strong></div>
        <div data-pop="5000" className="paid"><Check />Règlement enregistré</div>
      </div>
    </div>
  );
}

function Summary() {
  return (
    <div data-frame="Bilan" data-duration="9600">
      <div className="sheet summary">
        <div className="sheet-heading"><Portrait /><div>Mission terminée<small>Dr Bernard · Cabinet des Tilleuls</small></div></div>
        <div className="week">
          {[12, 13, 14, 15, 16].map((day, i) => (
            <div key={day} data-rise={900 + i * 380}>{day}<Check data-pop={2000 + i * 380} /></div>
          ))}
        </div>
        <div className="total" data-rise="4200">5 jours en mai <strong>1 400 €</strong></div>
      </div>
    </div>
  );
}

const captions = {
  criteria: 'Le Dr Bernard et le cabinet des Tilleuls conviennent d’un remplacement du 12 au 16 mai à Lyon.',
  matching: 'Les médecins partagent les pièces du dossier, les informations du cabinet et prévoient un échange en fin de journée.',
  report: 'Pour cinq jours de remplacement, 70 % de 2 000 € d’honoraires donnent une rétrocession de 1 400 €.',
};

export function Scenes({ stage }: { stage: keyof typeof captions }) {
  return (
    <figure className="scene" aria-label={`Exemple fictif. ${captions[stage]}`}>
      <div className="film" aria-hidden="true">
        {stage === 'criteria' && <><AreaMap /><Details /><Conversation /></>}
        {stage === 'matching' && <><Documents /><Details brief /><Conversation during /></>}
        {stage === 'report' && <><Payment /><Summary /></>}
      </div>
      <figcaption>Exemple illustré</figcaption>
      <button className="ml-sequence-control" type="button" hidden aria-label="Mettre l’animation en pause">
        <Pause /><Play /><ChevronRight />
      </button>
    </figure>
  );
}
