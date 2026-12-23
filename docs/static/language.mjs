// Locale is selected before the first result is drawn. No cookies or storage.
const wanted = new URLSearchParams(location.search).get('lang');
export const german =
  wanted === 'de' || (wanted !== 'en' && navigator.language.toLowerCase().startsWith('de'));
export const tr = (en, de) => (german ? de : en);
const euro = new Intl.NumberFormat(german ? 'de-DE' : 'en-IE', {
  style: 'currency',
  currency: 'EUR',
});
export const money = (cents) => (cents == null ? '—' : euro.format(cents / 100));
const phrases = new Map([
  ['Make change', 'Rückgeld berechnen'],
  ['Price (€)', 'Preis (€)'],
  ['Cash received (€)', 'Erhalten (€)'],
  ['Clear amounts', 'Beträge löschen'],
  ['Apply scale and scan', 'Mit Maßstab prüfen'],
  [
    'Uses only counted coins and notes. This calculation leaves the count unchanged.',
    'Nur gezählte Münzen und Scheine werden berücksichtigt. Die Zählung bleibt unverändert.',
  ],
  ['Take photo', 'Foto aufnehmen'],
  ['Camera', 'Kamera'],
  ['Photograph a tray', 'Münzen fotografieren'],
  ['Live camera preview', 'Kameravorschau'],
  [
    'Hold the camera parallel to the tray. Leave space around each coin.',
    'Kamera parallel zur Ablage halten. Zwischen den Münzen Platz lassen.',
  ],
  ['Coin inspection', 'Münzprüfung'],
  ['Guide', 'Anleitung'],
  ['Open photo', 'Foto wählen'],
  ['or drop a JPEG or PNG', 'oder JPEG/PNG ablegen'],
  ['Demo tray', 'Beispiel'],
  ['Scale', 'Maßstab'],
  ['Scan photo', 'Foto prüfen'],
  ['Optional', 'Optional'],
  ['Guides', 'Marken'],
  ['Save JPEG', 'JPEG laden'],
  ['Export CSV', 'CSV laden'],
  ['Count', 'Stück'],
  ['Euro estimate', 'Schätzung'],
  ['Coin', 'Münze'],
  ['Diameter', 'Durchmesser'],
  ['Estimate', 'Schätzung'],
  ['Choose denomination', 'Nennwert wählen'],
  ['Close', 'Schließen'],
  ['Cash count', 'Kassensturz'],
  ['Count cash', 'Kasse zählen'],
  ['Back to tray', 'Zum Foto'],
  [
    'Check a tray, count banknotes and compare with the till.',
    'Münzen prüfen, Scheine zählen und die Kasse abgleichen.',
  ],
  [
    'Enter quantities by hand or review the photo first. Only confirmed trays are added. This count lasts until the tab is closed or reloaded.',
    'Stückzahlen eingeben oder zuerst das Foto prüfen. Nur bestätigte Fotos werden übernommen. Schließen oder Neuladen des Tabs löscht die Zählung.',
  ],
  ['Review coins', 'Münzen prüfen'],
  [
    'Check every value. Correct a coin or exclude it. Add missed coins to the quantities below.',
    'Jeden Betrag prüfen, korrigieren oder auslassen. Fehlende Münzen unten ergänzen.',
  ],
  ['Add reviewed tray', 'Münzen übernehmen'],
  ['Coins', 'Münzen'],
  ['Banknotes', 'Banknoten'],
  ['Counted cash', 'Istbestand'],
  ['Expected in till (€)', 'Sollbestand (€)'],
  ['Keep for next shift (€)', 'Wechselgeld für nächste Schicht (€)'],
  ['Clear count', 'Zählung löschen'],
  ['Print', 'Drucken'],
  ['Export count CSV', 'Zählung als CSV'],
  [
    'Counting aid only. Check the physical cash before a handover. No payments, bank deposits or authenticity checks are performed.',
    'Zählhilfe. Bargeld vor der Übergabe nachzählen. Keine Zahlungen, Einzahlungen oder Echtheitsprüfung.',
  ],
  [
    'Processed on this device. Your photo stays in this tab. The estimate uses diameter alone. Count by hand before handling cash.',
    'Lokale Verarbeitung im Browser. Das Foto bleibt in diesem Tab. Die Schätzung beruht auf dem Durchmesser. Bargeld von Hand nachzählen.',
  ],
  ['Scan a coin tray', 'Münzen fotografieren'],
  ['Recent scans', 'Letzte Scans'],
  [
    'Only the last 20 scan summaries are kept on this computer. Demo scans and photographs are never saved.',
    'Nur die letzten 20 Ergebnisse bleiben auf diesem Computer. Fotos und Beispiele werden nicht gespeichert.',
  ],
  ['Local time', 'Ortszeit'],
  ['Unmatched', 'Unklar'],
  ['Matched value', 'Zugeordnet'],
  ['Previous coin', 'Vorherige Münze'],
  ['Next coin', 'Nächste Münze'],
  ['Enlarge selected coin', 'Münze vergrößern'],
  ['Detail of selected coin', 'Vergrößerte Münze'],
  ['Coin photograph with numbered measurements', 'Münzfoto mit nummerierten Messwerten'],
  ['Detected coins', 'Erkannte Münzen'],
  ['Measurements', 'Messwerte'],
  ['Optical inspection', 'Optische Prüfung'],
  ['Scale, pixels per millimetre', 'Maßstab, Pixel pro Millimeter'],
  ['Toggle detection guides', 'Marken ein- oder ausblenden'],
  ['Download annotated photo', 'Markiertes Foto herunterladen'],
  ['Enlarged preview of selected coin', 'Vergrößerte Darstellung der Münze'],
  ['Use a readable JPEG or PNG photograph.', 'Eine lesbare JPEG- oder PNG-Datei wählen.'],
  ['Choose a JPEG or PNG smaller than 8 MiB.', 'Eine JPEG- oder PNG-Datei unter 8 MiB auswählen.'],
  [
    'Use a photo of at most 16 MP and at least 32 px per side.',
    'Foto mit höchstens 16 MP und mindestens 32 Pixeln je Seite verwenden.',
  ],
  [
    'Use a less panoramic photo with space around each coin.',
    'Ein weniger breites Foto mit Platz um jede Münze verwenden.',
  ],
  [
    'Could not decode this photo. Try a JPEG or PNG.',
    'Foto nicht lesbar. Ein JPEG oder PNG auswählen.',
  ],
  ['Choose a readable JPEG or PNG photo.', 'Ein lesbares JPEG oder PNG auswählen.'],
  ['Photo ready. Select Scan photo to inspect it.', 'Foto bereit. „Foto prüfen“ starten.'],
  ['Measuring coins…', 'Münzen werden vermessen…'],
  ['Select a known value to calibrate.', 'Zur Kalibrierung einen Nennwert auswählen.'],
  ['No euro diameter within 0.30 mm', 'Kein Euro-Nennwert innerhalb von 0,30 mm'],
  ['Drop one JPEG or PNG at a time.', 'Genau ein JPEG oder PNG ablegen.'],
  ['Your first uploaded scan will appear here.', 'Hier erscheint der erste Scan.'],
  ['Could not load recent scans.', 'Scans konnten nicht geladen werden.'],
]);
export const translate = (text) => (german ? phrases.get(text) || text : text);

document.documentElement.lang = german ? 'de' : 'en';
const lang = document.getElementById('lang');
lang.textContent = tr('DE', 'EN');
const next = new URL(location.href);
next.searchParams.set('lang', tr('de', 'en'));
lang.href = next.href;
lang.setAttribute('aria-label', tr('DE · Auf Deutsch', 'EN · Switch to English'));
if (german) {
  document.title = 'Numismatist · Münzprüfung und Kassensturz';
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const n = walker.currentNode;
    const phrase = n.data.trim();
    if (phrases.has(phrase)) n.data = n.data.replace(phrase, phrases.get(phrase));
  }
  for (const node of document.querySelectorAll('[title],[aria-label]')) {
    for (const key of ['title', 'aria-label']) {
      if (node.hasAttribute(key)) node.setAttribute(key, translate(node.getAttribute(key)));
    }
  }
  const lines = [
    'Münzen mit Abstand auf eine einfarbige, kontrastreiche Fläche legen. Bei weichem Licht direkt von oben fotografieren.',
    'Ein JPEG oder PNG mit höchstens 16 Megapixeln und unter 8 MiB wählen. „Foto prüfen“ startet die Zählung.',
    'Eine bekannte Münze auswählen, ihren Nennwert angeben und das Foto erneut prüfen. Alternativ den Maßstab eintragen. 100 Pixel auf 25 mm ergeben 4 px/mm.',
    'Eine Markierung oder Zeile wählen. Die Vorschau lässt sich vergrößern. Mit den Pfeiltasten zwischen den Münzen wechseln.',
    '„JPEG laden“ speichert das markierte Bild. „CSV laden“ exportiert die Messdaten. Für den Kassensturz jede Münze prüfen, übernehmen und Scheine ergänzen.',
  ];
  document.querySelectorAll('#guide li').forEach((li, i) => (li.textContent = lines[i]));
  document.querySelector('#guide p').textContent =
    'Euro-Schätzung mit 0,30 mm Toleranz. Beträge von Hand prüfen.';
  for (const option of document.querySelectorAll('#reference [data-cents]'))
    option.textContent =
      money(+option.dataset.cents) + ' · ' + option.value.replace('.', ',') + ' mm';
}
