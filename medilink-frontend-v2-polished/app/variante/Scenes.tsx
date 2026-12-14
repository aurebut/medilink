import Image from 'next/image';
import { ArrowLeftRight, ArrowRight, Building2, CalendarDays, Check, ChevronRight, Clock3, Coffee, DoorOpen, FileText, FolderOpen, Laptop, MapPin, ParkingCircle, Pause, Phone, Play, Stethoscope, UserRound, Users } from 'lucide-react';
import sarah from '@/public/landing-assets/people/sarah-bernard.webp';
import thomas from '@/public/landing-assets/people/thomas-martin.webp';
import practice from '@/public/landing-assets/people/cabinet-des-tilleuls.webp';

function Portrait({ holder = false }) {
  return <Image className="portrait" src={holder ? thomas : sarah} alt="" width={100} height={100} />;
}

const comparisons = [
  {
    name: 'Disponibilités et secteur',
    rows: [
      [MapPin, 'Secteur', 'Lyon et alentours', 'Lyon 6ᵉ'],
      [Clock3, 'Horaires', '8 h – 19 h', '8 h 30 – 18 h'],
      [Laptop, 'Logiciel', 'Doctolib ou Maiia', 'Doctolib'],
    ],
  },
  {
    name: 'Conditions d’exercice',
    rows: [
      [Stethoscope, 'Spécialité', 'Médecine générale', 'Médecine générale'],
      [Users, 'Patientèle', 'Tous âges', 'Adultes et enfants'],
      [Building2, 'Cadre', 'Seule ou en groupe', 'Cabinet de groupe'],
    ],
  },
] as const;

function Criteria() {
  return (
    <>
      {comparisons.map(({ name, rows }) => (
        <div key={name} data-frame={name} data-duration="11400">
          <div className="criteria-pairs">
            {rows.map(([Icon, label, doctor, office], i) => (
              <div key={label} className="criteria-pair" data-rise={i === 0 ? -1700 : i * 2125 - 500}>
                <span><Icon />{label}</span>
                <b>{doctor}</b>
                <span className="tick" data-pop={i * 2125 + 1100}><Check /></span>
                <b>{office}</b>
              </div>
            ))}
          </div>
        </div>
      ))}
      <div className="match-people">
        <div className="match-link"><ArrowLeftRight /></div>
        <div className="pin doctor-pin"><Portrait /><b>Dr Bernard<small>Remplaçante</small></b><i className="pin-point" /></div>
        <div className="pin office-pin"><Image className="portrait" src={practice} alt="" width={100} height={100} /><b>Cabinet des Tilleuls<small>Dr Martin</small></b><i className="pin-point" /></div>
      </div>
    </>
  );
}

function AreaMap() {
  const route = 'M130 271 C198 269 185 183 271 202 S369 123 458 137';
  return (
    <div className="area-map" data-frame="Carte" data-duration="9200">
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
        <g className="route">
          <path d={route} stroke="white" strokeWidth="10" />
          <path d={route} stroke="#2166d5" strokeWidth="4" strokeDasharray="2 10" strokeLinecap="round" />
          <path d={route} data-draw="" pathLength="1" stroke="#2166d5" strokeWidth="4" strokeDasharray="1" strokeLinecap="round" />
        </g>
      </svg>
      <div className="nearby"><UserRound /></div>
      <div className="nearby"><Building2 /></div>
      <div className="nearby"><UserRound /></div>
      <div className="nearby"><Building2 /></div>
      <div data-rise="2800" className="map-date"><CalendarDays />12 – 16 mai <span>·</span> Lyon 6ᵉ</div>
    </div>
  );
}

function Brief() {
  const rows = [
    [Clock3, 'Consultations', '8 h 30 – 18 h'],
    [DoorOpen, 'Entrée', 'Cour intérieure'],
    [ParkingCircle, 'Stationnement', 'Sur place'],
    [Laptop, 'Logiciel', 'Doctolib'],
    [Phone, 'Contact', 'Secrétariat'],
    [Coffee, 'Pause café', 'Salle du personnel'],
  ] as const;
  return (
    <div data-frame="Infos pratiques" data-duration="15700">
      <div className="sheet details-sheet">
        <div className="sheet-heading">
          <div className="participants">
            <Image src={practice} alt="" width={100} height={100} />
          </div>
          <div>Infos pratiques<small>Cabinet des Tilleuls</small></div>
        </div>
        {rows.map(([Icon, name, value], i) => (
          <div key={name} data-rise={400 + i * 650} className="fact">
            <Icon />{name}<strong>{value}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function Conversation({ during = false }) {
  return (
    <div data-frame={during ? 'Pendant la mission' : 'Contrat'} data-duration={during ? 11700 : 13500}>
      <div className="exchange">
        <div data-rise="0" className="bubble">
          <Portrait holder />
          <div><b>Dr Martin</b>{during ? 'Tout se passe bien au cabinet ?' : 'Du 12 au 16 mai, 70 % de rétrocession sous 7 jours. Ça vous va ?'}</div>
        </div>
        <div className="typing" data-until="3800"><i /><i /><i /></div>
        <div data-rise="3800" className="bubble reply">
          <Portrait />
          <div><b>Dr Bernard</b>{during ? 'Oui, merci ! On fait le point après les consultations ?' : 'Oui, les dates me vont. On relit le contrat ensemble ?'}</div>
        </div>
        <div data-rise="7400" className="resolution">
          {during ? <><Clock3 />Point prévu à 18 h</> : <><FileText />Contrat partagé pour relecture</>}
        </div>
      </div>
    </div>
  );
}

function Documents() {
  return (
    <div data-frame="Documents" data-duration="11900">
      <div className="folder">
        {['Contrat de remplacement', 'Attestation RCP', 'Licence ou autorisation'].map((name, i) => (
          <div key={name} className="paper" data-file={i}>
            <FileText /><span>{name}{i === 2 && <small>Si nécessaire</small>}</span><span className="tick" data-pop={1050 + i * 2700}><Check /></span>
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
    <div data-frame="Rétrocession" data-duration="11200">
      <div className="sheet receipt">
        <div className="payment-route">
          <Portrait holder />Dr Martin <ArrowRight /><Portrait />Dr Bernard
        </div>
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
    <div data-frame="Bilan" data-duration="12300">
      <div className="sheet summary">
        <div className="sheet-heading"><Portrait /><div>Mission terminée<small>Dr Bernard · Cabinet des Tilleuls</small></div></div>
        <div className="week">
          {[12, 13, 14, 15, 16].map((day, i) => (
            <div key={day} data-rise={900 + i * 380}>{day}<Check data-pop={2000 + i * 380} /></div>
          ))}
        </div>
        <div className="activity" data-rise="3500">5 jours en mai <span>·</span> 90 consultations</div>
        <div className="handover" data-rise="4500"><Check />Transmissions réunies</div>
        <div className="total" data-rise="5500">Règlement enregistré <strong>1 400 €</strong></div>
      </div>
    </div>
  );
}

const captions = {
  criteria: 'Le Dr Bernard cherche à Lyon et alentours, entre 8 h et 19 h, et connaît Doctolib et Maiia. Le cabinet des Tilleuls à Lyon 6ᵉ propose 8 h 30 à 18 h sur Doctolib. Les deux profils correspondent aussi pour la médecine générale, les consultations adultes et enfants et le travail en groupe. La carte relie la remplaçante et le cabinet. Les deux médecins confirment les dates du 12 au 16 mai et une rétrocession de 70 % versée sous sept jours, puis relisent le contrat ensemble.',
  matching: 'Les médecins partagent contrat, attestation RCP, justificatifs et, si nécessaire, licence ou autorisation. Le cabinet précise les horaires, l’entrée, le stationnement, le logiciel, le contact du secrétariat et la salle de pause. Les médecins prévoient un point à 18 h.',
  report: 'Le Dr Martin verse au Dr Bernard 70 % de 2 000 € d’honoraires, soit 1 400 €. Le bilan du 12 au 16 mai réunit cinq jours, 90 consultations, les transmissions et le règlement enregistré.',
};

export function Scenes({ stage }: { stage: keyof typeof captions }) {
  return (
    <figure className="scene" aria-label={`Exemple fictif. ${captions[stage]}`}>
      <div className="film" aria-hidden="true">
        {stage === 'criteria' && <><Criteria /><AreaMap /><Conversation /></>}
        {stage === 'matching' && <><Documents /><Brief /><Conversation during /></>}
        {stage === 'report' && <><Payment /><Summary /></>}
      </div>
      <figcaption>Exemple illustré</figcaption>
      <button className="ml-sequence-control" type="button" hidden aria-label="Mettre l’animation en pause">
        <Pause /><Play /><ChevronRight />
      </button>
    </figure>
  );
}
