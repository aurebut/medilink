import captures from '@/public/landing-assets/interface/manifest.json';

function Preview({ name, alt }: { name: 'mission' | 'messages' | 'documents'; alt: string }) {
  const { width, height, files } = captures.assets.find(asset => asset.name === name && asset.device === 'desktop')!;
  const [normal, retina] = files.map(file => '/landing-assets/interface/' + file);
  return (
    <figure>
      <picture>
        <img src={normal} srcSet={`${normal} 1x, ${retina} 2x`} width={width} height={height} loading="lazy" alt={alt} />
      </picture>
      <figcaption>Aperçu de Mely · Données fictives</figcaption>
    </figure>
  );
}

function Benefits({ items }: { items: [string, string][] }) {
  return (
    <ol>
      {items.map(([title, detail], index) => (
        <li key={title}>
          <span aria-hidden="true">0{index + 1}</span>
          <div><h3>{title}</h3><p>{detail}</p></div>
        </li>
      ))}
    </ol>
  );
}

export default function PlatformSections() {
  return (
    <div className="wrap platform-sections">
      <section id="continuite" className="platform-overview" aria-labelledby="tracking-title">
        <p className="label">Le suivi du remplacement</p>
        <h2 id="tracking-title">Pendant le remplacement, savoir <em>où en est la mission.</em></h2>
        <p>Retrouvez les dates confirmées, les documents et le suivi de la rétrocession à chaque étape de votre remplacement.</p>
        <Preview name="mission" alt="Suivi de la mission au cabinet des Tilleuls, de la confirmation au règlement" />
        <Benefits items={[
          ['Les moments clés', 'De la mission confirmée à la rétrocession, gardez le fil.'],
          ['La prochaine étape', 'Repérez ce qui est en cours et ce qui reste à finaliser.'],
          ['Les informations utiles', 'Consultez le brief, les contacts et les conditions convenues.'],
        ]} />
      </section>
      <section id="communication" className="platform-split" aria-labelledby="messages-title">
        <div>
          <p className="label">La préparation du remplacement</p>
          <h2 id="messages-title">Retrouvez les <em>échanges</em> et les <em>points à finaliser</em> avant le premier jour.</h2>
          <p>Chaque remplacement possède son dossier avec les messages, les documents et les conditions confirmées.</p>
          <Benefits items={[
            ['Reprenez la conversation', 'Retrouvez les échanges liés à ce remplacement.'],
            ['Vérifiez les conditions convenues', 'Dates, horaires et rétrocession restent consultables.'],
            ['Identifiez ce qui reste à confirmer', 'Repérez l’étape en cours et la suite à donner.'],
          ]} />
        </div>
        <Preview name="messages" alt="Discussion entre les deux médecins sur les horaires et les consignes du cabinet" />
      </section>
      <section id="dossier" className="platform-split platform-dossier" aria-labelledby="dossier-title">
        <div>
          <p className="label">Les documents du remplacement</p>
          <h2 id="dossier-title">Vos documents réunis <em>dans un espace commun.</em></h2>
          <p>Pour vos remplacements en exercice libéral individuel, générez votre contrat, réunissez vos justificatifs et transmettez votre dossier depuis un espace partagé.</p>
          <Benefits items={[
            ['Un contrat préparé ensemble', 'Retrouvez les identités, les dates et la rétrocession dans un contrat prêt à relire et à signer.'],
            ['Les pièces utiles à votre situation', 'Réunissez vos justificatifs d’assurance RCP, d’inscription à l’Ordre ou de licence et l’autorisation lorsqu’elle est nécessaire.'],
            ['Un dossier prêt à transmettre', 'Choisissez les documents et leur destinataire, puis retrouvez l’historique des envois.'],
          ]} />
        </div>
        <Preview name="documents" alt="Dossier partagé avec le contrat de remplacement, la déclaration à l’Ordre et les justificatifs professionnels" />
      </section>
    </div>
  );
}
