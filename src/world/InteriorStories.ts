export interface SafeHouseStory {
  title: string;
  body: string;
}

/**
 * 26 distinct Romanian micro-stories found inside the 26 enterable Safe Houses of Branesti.
 * Each house tells a grounded human fragment of how the Eclipse and Quarantine hit the town.
 */
export const SAFE_HOUSE_STORIES: SafeHouseStory[] = [
  {
    title: 'Bilet pe masa din bucătărie — Familia Radulescu',
    body: 'Am plecat cu masina verisorului spre Pantelimon înainte să inchida DN3. Dacă intri aici, găsești sare in dulapul de sus și conserve sub chiuveta. Nu stinge becul de la hol dacă auzi pași pe veranda.',
  },
  {
    title: 'Jurnal foto — Camera Obscura',
    body: 'Am developat rola trasa la 00:00 lângă Halta Brănești-Sat. Pe negativ apare o silueta înaltă chiar între stâlpii peronului, desi la fata locului nu era nimeni. Blițul o alungă câteva secunde.',
  },
  {
    title: 'Caiet de partituri — Casa Muzicianului',
    body: 'De când soarele a rămas negru peste Ilfov, corzile chitarei vibreaza singure spre ora 03:00, odata cu clopotele de la Mănăstirea Pasărea. Am închis obloanele și am presarat sare pe pervaz.',
  },
  {
    title: 'Însemnări ale profesorului de biologie',
    body: 'Elevii de la Colegiul Silvic au fost evacuati marti dimineață. Am rămas să strang planurile rețelei de canalizare: gura de evacuare din sudul Lacului Pustnicu trece pe sub cordonul rutier.',
  },
  {
    title: 'Lista de cumparaturi neterminata',
    body: 'Baterii AA, chibrituri, două paini de la Mircea Cimpoeaș, sare grunjoasă. Poliția a trecut cu megafonul la 18:00 și ne-a zis să nu iesim după 22:00. Cainele latra spre padure fără oprire.',
  },
  {
    title: 'Fisa de atelier — Mesterul Ion',
    body: 'Ranga din colț a fortat lacatul de la magazia garii când au căzut barierele. Dacă ai nevoie de piese de upgrade, caută in lazile metalice lasate pe lângă statiile de transformare.',
  },
  {
    title: 'Carnet de vanatoare — Cabana de la margine',
    body: 'Nu sunt lupi obisnuiti. Ochii le lucesc galben în beznă si fug imediat ce arunci o fumigena. Dacă auzi haita urland spre lac, urca in Foisorul de Supraveghere de la Canton.',
  },
  {
    title: 'Bilet lipit pe monitor',
    body: 'A picat fibra și 4G-ul de trei ori săptămână asta. Când cade curentul pe strada, nu merge nici 112. Am lăsat două baterii și un bandaj pe birou — bafta celui care intra după mine.',
  },
  {
    title: 'Scrisoare către bunica din Pasărea',
    body: 'Politistii de la filtrul DN3 ne-au oprit la pod. Agentul Alexandru Gogoașă ne-a spus să ne intoarcem acasă până la schimbul de dimineață de la 06:30. Ai grija să ții usa încuiată.',
  },
  {
    title: 'Raport de tura — Electrician CFR',
    body: 'Releul de la trecerea la nivel rămâne blocat pe roșu cu două minute înainte de miezul nopții, desi nu figureaza niciun tren in grafic pe Linia 800. Cineva totusi aprinde luminile in vagoane.',
  },
  {
    title: 'Rețetă de tămâie de la parohie',
    body: 'Parintele mi-a dat pachete de tămâie și sare sfințită de la Biserica Brănești. Fumul ține departe umbrele care bat in geamuri in nopțile de Totalitate.',
  },
  {
    title: 'Bon fiscal și nota de mana — Magazin Mixt',
    body: 'Mircea a rămas pe pozitii și vinde provizii chiar și sub carantina. Dacă rămâi fără bani, caută obiecte de valoare prin casele parasite sau ajută localnicii.',
  },
  {
    title: 'Schita cursului Lacului Pustnicu',
    body: 'Sub tablierul ruginit al podului cineva a scris ceva cu vopsea care nu se vede cu ochiul liber. Doar prin modul infraroșu al aparatului foto apare mesajul întreg.',
  },
  {
    title: 'Bilet sub presul de la intrare',
    body: 'Cheia de rezerva e la vecinul de peste drum. Dacă se aude o bataie ritmica in geam și nu vezi pe nimeni, NU deschide și ascunde-te in dulap pana trec pasii.',
  },
  {
    title: 'Notita paznicului de noapte',
    body: 'Becurile de pe stâlpi se sting unul câte unul când se apropie silueta cu felinar chihlimbariu. Localnicii ii soptesc numele: Oliver Varga Leonard. Nu alerga in linie dreapta.',
  },
  {
    title: 'Aviz de evacuare stampilat — Primaria Brănești',
    body: 'Ordinul 14/ILFOV interzice fotografierea cordonului și accesul in Pădurea Pustnicu. Comisarul-Șef Mihai Postolache coordonează patrulele de la Postul de Poliție.',
  },
  {
    title: 'Jurnalul unei eleve de liceu',
    body: 'In Penumbră cerul pare de plumb și toată curtea scolii tace. Terenul de baschet e gol, iar mingea a rămas sub panou. Sper să ne intoarcem când trece eclipsă.',
  },
  {
    title: 'Carnet mecanic auto — Garaj Vest',
    body: 'Loganul alb IF 07 BRN de lângă parc încă pornește la sfert dacă are benzina. Portbagajul ține bine proviziile, dar motorul atrage atentia în beznă totală.',
  },
  {
    title: 'Bilet lăsat pe radio',
    body: 'Pe 104.7 FM vorbește Tănăsescu David din parc. El știe unde s-au adapostit ceilalti și ține legătură cu toți supraviețuitorii ramasi în comună.',
  },
  {
    title: 'Insemnare din pivnita — Cartierul Bisericii',
    body: 'După prima săptămână de carantina, cordonul s-a strans și mai tare. Am auzit sirena primăriei la 17:45 — semnul ca întunericul coboară și trebuie să fii deja sub acoperiș.',
  },
  {
    title: 'Scrisoare neterminata — Casa de pe colț',
    body: 'Am văzut trei lumini albe plutind deasupra malului lacului. Vecinul a rămas nemiscat privindu-le și abia l-am tras înapoi cu lanterna. Nu privi Ielele fără bliț.',
  },
  {
    title: 'Foaie de inventar — Baza de Aprovizionare',
    body: 'Lazi cu truse medicale, canistre și cartușe au fost mutate spre centrul comunei. Cifre scrise cu marker pe capac: 1407, 2200, 1408 — codurile seifurilor de teren.',
  },
  {
    title: 'Bilet lângă pat — Casa de la Livada',
    body: 'Somnul reface puterile, dar numai când ai pus sare la ferestre și e curent pe strada. In nopțile cu pana generală nu indrazni să inchizi ochii.',
  },
  {
    title: 'Nota despre gura de canal',
    body: 'Canalizarea de sub DN3 te scoate din orice blocaj al patrulelor, dar jos e bezna completă și șobolanii nu se feresc de pasii tai. Ține lanterna încărcată.',
  },
  {
    title: 'Mesaj lipit pe usa dulapului',
    body: 'Dacă o umbra îți bate in fereastră, stinge becul de la intrerupatorul de lângă usa și bagă-te in dulap. In întuneric nu isi dau seama ca ești înăuntru.',
  },
  {
    title: 'Ultima fila — Casa de lângă padure',
    body: 'Dosarul Pustnicu nu trebuie să ramana îngropat in Ilfov. Aduna toate cele 7 dovezi și decide cui le incredintezi: presei, Poliției sau ritualului de la Biserica.',
  },
];
