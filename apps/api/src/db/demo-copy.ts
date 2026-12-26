/**
 * Demo texts: what it is, how it is made, what to wear it with. They only state what the
 * product's name and photo show; exact fabrics, fit and model sizes come from the team.
 */
export interface DemoCopy {
  description: string;
  descriptionSq: string;
  details: string;
  detailsSq: string;
  /** Slugs for "Complete the look". */
  look: string[];
}

const care = {
  tailoring: {
    en: '- Hang it on a wide hanger after wearing\n- Follow the care label inside for cleaning',
    sq: '- Vareni në varëse të gjerë pas përdorimit\n- Për pastrimin, ndiqni etiketën brenda',
  },
  knit: {
    en: '- Dry flat and store folded, so it keeps its shape\n- Follow the care label inside for washing',
    sq: '- Thajeni të shtrirë dhe ruajeni të palosur, që ta mbajë formën\n- Për larjen, ndiqni etiketën brenda',
  },
  shirt: {
    en: '- Wash with similar colors\n- Follow the care label inside for washing and ironing',
    sq: '- Lajeni me ngjyra të ngjashme\n- Për larjen dhe hekurosjen, ndiqni etiketën brenda',
  },
  shoes: {
    en: '- Wipe clean with a soft cloth\n- Let them dry away from direct heat',
    sq: '- Pastroni me një leckë të butë\n- Lërini të thahen larg nxehtësisë së drejtpërdrejtë',
  },
};

const withCare = (fabric: [string, string], kind: keyof typeof care) => ({
  details: `- ${fabric[0]}\n${care[kind].en}`,
  detailsSq: `- ${fabric[1]}\n${care[kind].sq}`,
});
const WOOL: [string, string] = ['Wool fabric', 'Pëlhurë leshi'];

export const demoCopy: Record<string, DemoCopy> = {
  'navy-wool-suit': {
    description:
      'The suit most wardrobes start with: navy wool with peak lapels and a clean line. It is dark enough for a wedding and plain enough for the office. Wear it with a light blue shirt by day, and a white one with a dark tie in the evening.',
    descriptionSq:
      'Kostumi me të cilin nis çdo gardërobë: lesh blu marine, me reverë të theksuar dhe vija të pastra. Mjaft i errët për dasmë, mjaft i thjeshtë për zyrë. Kombinojeni me këmishë të kaltër gjatë ditës dhe me këmishë të bardhë e kravatë të errët në mbrëmje.',
    ...withCare(WOOL, 'tailoring'),
    look: ['sky-blue-oxford-shirt', 'horsebit-loafer'],
  },
  'white-tuxedo-jacket': {
    description:
      'A white dinner jacket for the evenings that ask for one: weddings, receptions and New Year. Keep everything else simple, with black trousers, a white shirt and black shoes, and let the jacket do the work.',
    descriptionSq:
      'Xhaketë smokingu e bardhë për mbrëmjet që e kërkojnë: dasma, pritje dhe Vit i Ri. Pjesën tjetër mbajeni të thjeshtë, me pantallona të zeza, këmishë të bardhë dhe këpucë të zeza.',
    details: care.tailoring.en,
    detailsSq: care.tailoring.sq,
    look: ['horsebit-loafer'],
  },
  'camel-overcoat': {
    description:
      'A camel coat that makes whatever is under it look considered. It goes over a suit on the way to work and over a knit at the weekend, and the warm shade sits well with navy, grey and black.',
    descriptionSq:
      'Pallto ngjyrë kamel që e ngre çdo veshje nën të. Shkon mbi kostum në rrugë për punë dhe mbi triko në fundjavë, ndërsa ngjyra e ngrohtë përshtatet me blunë, grinë dhe të zezën.',
    details: care.tailoring.en,
    detailsSq: care.tailoring.sq,
    look: ['navy-wool-suit', 'merino-polo-knit'],
  },
  'shearling-collar-coat': {
    description:
      'A winter coat with a soft, warm collar that you can turn up when the wind does. Made for cold mornings in the city. Wear it over a knit with dark trousers.',
    descriptionSq:
      'Pallto dimri me jakë të butë e të ngrohtë, që ngrihet kur fryn era. E menduar për mëngjeset e ftohta në qytet. Visheni mbi triko, me pantallona të errëta.',
    details: '- Soft pile collar\n- Follow the care label inside for cleaning',
    detailsSq: '- Jakë e butë me push\n- Për pastrimin, ndiqni etiketën brenda',
    look: ['merino-polo-knit'],
  },
  'merino-polo-knit': {
    description:
      'A fine merino polo that sits between a shirt and a jumper. It is smart enough under a blazer and easy enough on its own with chinos.',
    descriptionSq:
      'Polo e hollë prej leshi merino, diku mes këmishës dhe trikos. Mjaft elegante nën xhaketë dhe mjaft e rehatshme vetëm, me pantallona chino.',
    ...withCare(['Merino wool knit', 'Thurje prej leshi merino'], 'knit'),
    look: ['houndstooth-blazer', 'horsebit-loafer'],
  },
  'striped-cotton-shirt': {
    description:
      'Clear, even stripes on crisp cotton, with a structured collar that stands up with or without a tie. Let it show under a plain navy or grey suit, or wear it open at the neck with chinos.',
    descriptionSq:
      'Vija të qarta e të rregullta në pambuk të freskët, me jakë që qëndron mirë me ose pa kravatë. Visheni nën një kostum njëngjyrësh blu a gri, ose të hapur te qafa me pantallona chino.',
    ...withCare(['Cotton fabric', 'Pëlhurë pambuku'], 'shirt'),
    look: ['navy-wool-suit'],
  },
  'leather-chelsea-boot': {
    description:
      'Black leather you can pull on without laces. The clean shape works under suit trousers as well as with jeans, so it covers the working week and the weekend.',
    descriptionSq:
      'Lëkurë e zezë që vishet pa lidhëse. Forma e pastër shkon si me pantallona kostumi, ashtu edhe me xhinse, për ditë pune e fundjavë.',
    ...withCare(['Leather upper, slip-on', 'Pjesa e sipërme prej lëkure, pa lidhëse'], 'shoes'),
    look: ['camel-overcoat'],
  },
  'horsebit-loafer': {
    description:
      'A polished loafer with a metal bit across the front and a thicker sole that gives it weight. Slip it on with a suit in place of lace-ups, or with cropped chinos and no visible sock.',
    descriptionSq:
      'Mokasina me shkëlqim, me tokëz metalike përpara dhe shuall më të trashë. Vishini me kostum në vend të këpucëve me lidhëse, ose me pantallona chino të shkurtra te kyçi.',
    details: `- Metal bit, thick sole, slip-on\n${care.shoes.en}`,
    detailsSq: `- Tokëz metalike, shuall i trashë, pa lidhëse\n${care.shoes.sq}`,
    look: ['navy-wool-suit', 'houndstooth-blazer'],
  },
  'burgundy-wool-suit': {
    description:
      'Deep burgundy wool with wide peak lapels: a suit for people who already own a navy one. A white shirt keeps it formal, and a patterned tie in red picks up the shade.',
    descriptionSq:
      'Lesh bordo i thellë me reverë të gjerë e të theksuar: kostum për ata që e kanë tashmë një blu. Këmisha e bardhë e mban formal, ndërsa një kravatë me motiv në të kuqe e nxjerr në pah ngjyrën.',
    ...withCare(WOOL, 'tailoring'),
    look: ['sky-blue-oxford-shirt', 'horsebit-loafer'],
  },
  'pinstripe-double-breasted-suit': {
    description:
      'Charcoal with a fine white pinstripe, six buttons and wide peak lapels. The double-breasted cut closes across the chest, so keep it buttoned and pair it with a plain shirt.',
    descriptionSq:
      'Gri antracit me vija të holla të bardha, gjashtë kopsa dhe reverë të gjerë. Prerja me dy rreshta kopsash mbyllet mbi gjoks, prandaj mbajeni të kopsitur dhe kombinojeni me këmishë njëngjyrëshe.',
    ...withCare(
      ['Six-button double-breasted jacket', 'Xhaketë me dy rreshta, gjashtë kopsa'],
      'tailoring',
    ),
    look: ['sky-blue-oxford-shirt', 'horsebit-loafer'],
  },
  'burgundy-velvet-blazer': {
    description:
      'A burgundy blazer with a soft velvet surface that catches the light. It is made for evenings out, and looks best over a black shirt with black trousers.',
    descriptionSq:
      'Xhaketë bordo me sipërfaqe të butë kadifeje që e kap dritën. E bërë për mbrëmje, duket më së miri mbi këmishë të zezë me pantallona të zeza.',
    ...withCare(['Velvet fabric', 'Pëlhurë kadifeje'], 'tailoring'),
    look: ['horsebit-loafer'],
  },
  'houndstooth-blazer': {
    description:
      'A small grey houndstooth check that reads as texture from a distance. With patch pockets and a relaxed look, it dresses up chinos and dresses down a shirt. Add a scarf when it turns cold.',
    descriptionSq:
      'Motiv i imët pied-de-poule në gri, që nga larg duket si teksturë. Me xhepa të qepur sipër dhe pamje të lirshme, shkon me pantallona chino dhe këmishë. Shtoni një shall kur ftohet.',
    details: `- Houndstooth check, patch pockets\n${care.tailoring.en}`,
    detailsSq: `- Motiv pied-de-poule, xhepa të qepur sipër\n${care.tailoring.sq}`,
    look: ['navy-poplin-shirt', 'horsebit-loafer'],
  },
  'striped-knit-polo': {
    description:
      'A short-sleeved knit polo in wide light blue and white stripes, with a contrast collar and cuffs and a zip at the neck. An easy choice for warm days, with light chinos or tailored shorts.',
    descriptionSq:
      'Polo e thurur me mëngë të shkurtra, me vija të gjera të kaltra e të bardha, jakë e mansheta në ngjyrë tjetër dhe zinxhir te qafa. E lehtë për ditë të ngrohta, me pantallona chino të çelëta.',
    ...withCare(['Zip neck, short sleeves', 'Zinxhir te qafa, mëngë të shkurtra'], 'knit'),
    look: ['horsebit-loafer'],
  },
  'casual-layering-set': {
    description:
      'A light blue zip-neck knit polo and black trousers, chosen to be worn together. One decision in the morning, and each piece works on its own as well.',
    descriptionSq:
      'Polo e thurur e kaltër me zinxhir te qafa dhe pantallona të zeza, të zgjedhura për t’u veshur bashkë. Një vendim i vetëm në mëngjes, dhe secila pjesë shkon edhe veçmas.',
    ...withCare(
      [
        'Knit polo and trousers; belt and shoes not included',
        'Polo e thurur dhe pantallona; rripi dhe këpucët nuk përfshihen',
      ],
      'knit',
    ),
    look: ['horsebit-loafer', 'houndstooth-blazer'],
  },
  'navy-poplin-shirt': {
    description:
      'Smooth navy poplin with pale buttons that stand out against it. Wear it tucked in under a grey blazer, or on its own with chinos when a white shirt feels too formal.',
    descriptionSq:
      'Poplin i lëmuar blu marine, me kopsa të çelëta që bien në sy. Visheni nën xhaketë gri, ose vetëm me pantallona chino kur këmisha e bardhë duket tepër formale.',
    ...withCare(['Poplin weave', 'Thurje poplin'], 'shirt'),
    look: ['houndstooth-blazer'],
  },
  'sky-blue-oxford-shirt': {
    description:
      'The light blue shirt that goes with everything you own. The Oxford weave has a little texture, so it looks right with a navy suit and just as good with the sleeves rolled up.',
    descriptionSq:
      'Këmisha e kaltër që shkon me gjithçka. Thurja Oxford ka pak teksturë, ndaj duket mirë me kostum blu marine dhe po aq mirë me mëngët e përveshura.',
    ...withCare(['Oxford weave', 'Thurje Oxford'], 'shirt'),
    look: ['navy-wool-suit'],
  },
};
