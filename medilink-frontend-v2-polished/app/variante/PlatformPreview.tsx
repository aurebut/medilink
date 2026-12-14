import { BatteryFull, Signal, Wifi } from 'lucide-react';
import captures from '@/public/landing-assets/interface/manifest.json';
import mobileCaptures from '@/public/landing-assets/walkthrough/manifest.json';
import './phone.css';

type PreviewProps = { name: 'mission' | 'messages' | 'documents'; alt: string };

export default function PlatformPreview({ name, alt }: PreviewProps) {
  const desktop = captures.assets.find(asset => asset.name === name && asset.device === 'desktop')!;
  const mobile = mobileCaptures.assets.find(asset => asset.name === name && asset.device === 'mobile')!;
  const [normal, retina] = desktop.files.map(file => `/landing-assets/interface/${file}?v=${desktop.sha256.slice(0, 12)}`);
  const [phone, phoneRetina] = mobile.files.map(file => '/landing-assets/walkthrough/' + file);
  const dossier = name === 'documents';

  return (
    <figure>
      <div className="handset">
        <div className="phone-screen">
          <div className="phone-status" aria-hidden="true">
            9:41
            <span><Signal /><Wifi /><BatteryFull /></span>
          </div>
          <div className="phone-content" {...(dossier && {
            tabIndex: 0, role: 'region', 'aria-label': 'Aperçu des documents du remplacement',
          })}>
            <picture>
              <source media="(max-width: 600px)" srcSet={`${phone} 1x, ${phoneRetina} 2x`} width={mobile.width} height={mobile.height} />
              <img src={normal} srcSet={`${normal} 1x, ${retina} 2x`} width={desktop.width} height={desktop.height} loading="lazy" alt={alt} />
            </picture>
          </div>
        </div>
      </div>
      {dossier && <span className="phone-hint">Faites défiler le dossier dans l’écran.</span>}
      <figcaption>Aperçu de Mely · Données fictives</figcaption>
    </figure>
  );
}
