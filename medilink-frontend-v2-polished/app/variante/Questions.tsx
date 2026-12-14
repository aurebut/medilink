import { Plus } from 'lucide-react';

const questions = [
  ['Comment les missions sont-elles proposées ?', 'Mely écarte les missions incompatibles avec vos critères indispensables, comme le niveau requis, les créneaux ou la zone de déplacement. Votre spécialité, les logiciels connus, la patientèle et les actes acceptés aident ensuite à classer les offres. Vous vérifiez les dates et échangez avec le cabinet sur la rétrocession et le délai de versement avant de vous engager.'],
  ['Quelles informations le cabinet doit-il renseigner ?', 'Indiquez les dates, les horaires, le lieu et la rétrocession proposée. Précisez aussi les particularités du cabinet, comme le logiciel utilisé, la patientèle ou les actes à prévoir.'],
  ['Comment confirmer un remplacement ?', 'Après vos échanges, le cabinet envoie une proposition finale qui précise les dates, les horaires et les conditions financières. Le remplaçant la vérifie avant de l’accepter.'],
  ['Que reste-t-il dans le dossier après la mission ?', 'Vous retrouvez les conditions convenues, les échanges et les documents partagés. Vous pouvez aussi suivre la validation de la fin de mission et le règlement de la rétrocession.'],
];

export default function Questions() {
  return (
    <section className="wrap faq" id="faq">
      <h2>Questions fréquentes</h2>
      <div>
        {questions.map(([question, answer]) => (
          <details key={question}>
            <summary>{question}<Plus /></summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
