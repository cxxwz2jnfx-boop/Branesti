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
    title: 'Bilet pe masa din bucatarie — Familia Radulescu',
    body: 'Am plecat cu masina verisorului spre Pantelimon inainte sa inchida DN3. Daca intri aici, gasesti sare in dulapul de sus si conserve sub chiuveta. Nu stinge becul de la hol daca auzi pasi pe veranda.',
  },
  {
    title: 'Jurnal foto — Camera Obscura',
    body: 'Am developat rola trasa la 00:00 langa Halta Branesti-Sat. Pe negativ apare o silueta inalta chiar intre stalpii peronului, desi la fata locului nu era nimeni. Blitul o alunga cateva secunde.',
  },
  {
    title: 'Caiet de partituri — Casa Muzicianului',
    body: 'De cand soarele a ramas negru peste Ilfov, corzile chitarei vibreaza singure spre ora 03:00, odata cu clopotele de la Manastirea Pasarea. Am inchis obloanele si am presarat sare pe pervaz.',
  },
  {
    title: 'Insemnari ale profesorului de biologie',
    body: 'Elevii de la Colegiul Silvic au fost evacuati marti dimineata. Am ramas sa strang planurile retelei de canalizare: gura de evacuare din sudul Lacului Pustnicu trece pe sub cordonul rutier.',
  },
  {
    title: 'Lista de cumparaturi neterminata',
    body: 'Baterii AA, chibrituri, doua paini de la Mircea Cimpoeas, sare grunjoasa. Politia a trecut cu megafonul la 18:00 si ne-a zis sa nu iesim dupa 22:00. Cainele latra spre padure fara oprire.',
  },
  {
    title: 'Fisa de atelier — Mesterul Ion',
    body: 'Ranga din colt a fortat lacatul de la magazia garii cand au cazut barierele. Daca ai nevoie de piese de upgrade, cauta in lazile metalice lasate pe langa statiile de transformare.',
  },
  {
    title: 'Carnet de vanatoare — Cabana de la margine',
    body: 'Nu sunt lupi obisnuiti. Ochii le lucesc galben in bezna si fug imediat ce arunci o fumigena. Daca auzi haita urland spre lac, urca in Foisorul de Supraveghere de la Canton.',
  },
  {
    title: 'Bilet lipit pe monitor',
    body: 'A picat fibra si 4G-ul de trei ori saptamana asta. Cand cade curentul pe strada, nu merge nici 112. Am lasat doua baterii si un bandaj pe birou — bafta celui care intra dupa mine.',
  },
  {
    title: 'Scrisoare catre bunica din Pasarea',
    body: 'Politistii de la filtrul DN3 ne-au oprit la pod. Agentul Alexandru Gogoasa ne-a spus sa ne intoarcem acasa pana la schimbul de dimineata de la 06:30. Ai grija sa tii usa incuiata.',
  },
  {
    title: 'Raport de tura — Electrician CFR',
    body: 'Releul de la trecerea la nivel ramane blocat pe rosu cu doua minute inainte de miezul noptii, desi nu figureaza niciun tren in grafic pe Linia 800. Cineva totusi aprinde luminile in vagoane.',
  },
  {
    title: 'Reteta de tamaie de la parohie',
    body: 'Parintele mi-a dat pachete de tamaie si sare sfintita de la Biserica Branesti. Fumul tine departe umbrele care bat in geamuri in noptile de Totalitate.',
  },
  {
    title: 'Bon fiscal si nota de mana — Magazin Mixt',
    body: 'Mircea a ramas pe pozitii si vinde provizii chiar si sub carantina. Daca ramai fara bani, cauta obiecte de valoare prin casele parasite sau ajuta localnicii.',
  },
  {
    title: 'Schita cursului Lacului Pustnicu',
    body: 'Sub tablierul ruginit al podului cineva a scris ceva cu vopsea care nu se vede cu ochiul liber. Doar prin modul infrarosu al aparatului foto apare mesajul intreg.',
  },
  {
    title: 'Bilet sub presul de la intrare',
    body: 'Cheia de rezerva e la vecinul de peste drum. Daca se aude o bataie ritmica in geam si nu vezi pe nimeni, NU deschide si ascunde-te in dulap pana trec pasii.',
  },
  {
    title: 'Notita paznicului de noapte',
    body: 'Becurile de pe stalpi se sting unul cate unul cand se apropie silueta cu felinar chihlimbariu. Localnicii ii soptesc numele: Oliver Varga Leonard. Nu alerga in linie dreapta.',
  },
  {
    title: 'Aviz de evacuare stampilat — Primaria Branesti',
    body: 'Ordinul 14/ILFOV interzice fotografierea cordonului si accesul in Padurea Pustnicu. Comisarul-Sef Mihai Postolache coordoneaza patrulele de la Postul de Politie.',
  },
  {
    title: 'Jurnalul unei eleve de liceu',
    body: 'In Penumbra cerul pare de plumb si toata curtea scolii tace. Terenul de baschet e gol, iar mingea a ramas sub panou. Sper sa ne intoarcem cand trece eclipsa.',
  },
  {
    title: 'Carnet mecanic auto — Garaj Vest',
    body: 'Loganul alb IF 07 BRN de langa parc inca porneste la sfert daca are benzina. Portbagajul tine bine proviziile, dar motorul atrage atentia in bezna totala.',
  },
  {
    title: 'Bilet lasat pe radio',
    body: 'Pe 104.7 FM vorbeste Tanasescu David din parc. El stie unde s-au adapostit ceilalti si tine legatura cu toti supravietuitorii ramasi in comuna.',
  },
  {
    title: 'Insemnare din pivnita — Cartierul Bisericii',
    body: 'Dupa prima saptamana de carantina, cordonul s-a strans si mai tare. Am auzit sirena primariei la 17:45 — semnul ca intunericul coboara si trebuie sa fii deja sub acoperis.',
  },
  {
    title: 'Scrisoare neterminata — Casa de pe colt',
    body: 'Am vazut trei lumini albe plutind deasupra malului lacului. Vecinul a ramas nemiscat privindu-le si abia l-am tras inapoi cu lanterna. Nu privi Ielele fara blit.',
  },
  {
    title: 'Foaie de inventar — Baza de Aprovizionare',
    body: 'Lazi cu truse medicale, canistre si cartuse au fost mutate spre centrul comunei. Cifre scrise cu marker pe capac: 1407, 2200, 1408 — codurile seifurilor de teren.',
  },
  {
    title: 'Bilet langa pat — Casa de la Livada',
    body: 'Somnul reface puterile, dar numai cand ai pus sare la ferestre si e curent pe strada. In noptile cu pana generala nu indrazni sa inchizi ochii.',
  },
  {
    title: 'Nota despre gura de canal',
    body: 'Canalizarea de sub DN3 te scoate din orice blocaj al patrulelor, dar jos e bezna completa si sobolanii nu se feresc de pasii tai. Tine lanterna incarcata.',
  },
  {
    title: 'Mesaj lipit pe usa dulapului',
    body: 'Daca o umbra iti bate in fereastra, stinge becul de la intrerupatorul de langa usa si baga-te in dulap. In intuneric nu isi dau seama ca esti inauntru.',
  },
  {
    title: 'Ultima fila — Casa de langa padure',
    body: 'Dosarul Pustnicu nu trebuie sa ramana ingropat in Ilfov. Aduna toate cele 7 dovezi si decide cui le incredintezi: presei, Politiei sau ritualului de la Biserica.',
  },
];
