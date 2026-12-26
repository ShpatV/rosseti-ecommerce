import type { AnswerInput } from './assistant.schemas.js';

type Starter = AnswerInput & { key: string };

const starter = (
  key: string,
  a: Pick<AnswerInput, 'questionEn' | 'questionSq' | 'answerEn' | 'answerSq'> & {
    en?: string[];
    sq?: string[];
    link?: string;
    suggested?: boolean;
  },
): Starter => ({
  key,
  questionEn: a.questionEn,
  questionSq: a.questionSq,
  wordingsEn: a.en ?? [],
  wordingsSq: a.sq ?? [],
  answerEn: a.answerEn,
  answerSq: a.answerSq,
  linkHref: a.link ?? null,
  suggested: a.suggested ?? false,
  published: true,
});

/**
 * First answers, written only from the shop's info pages and what the shop can
 * do today. Staff load them once in the admin and then own them.
 */
export const STARTER_ANSWERS: Starter[] = [
  starter('delivery-price', {
    questionEn: 'How much is delivery?',
    questionSq: 'Sa kushton dërgesa?',
    en: [
      'shipping cost',
      'delivery fee',
      'is delivery free',
      'how much is shipping',
      'postage price',
    ],
    sq: [
      'sa eshte posta',
      'cmimi i dergeses',
      'a eshte posta falas',
      'dergesa falas',
      'sa kushton posta',
      'transporti sa kushton',
    ],
    answerEn:
      'Delivery in Kosovo: {deliveryFee}.\nFree for orders from {freeDeliveryFrom}.\nYou always see the final price before you order.',
    answerSq:
      'Dërgesa në Kosovë: {deliveryFee}.\nFalas për porosi nga {freeDeliveryFrom}.\nÇmimin përfundimtar e shihni gjithmonë para porosisë.',
    link: '/pages/delivery',
    suggested: true,
  }),
  starter('delivery-time', {
    questionEn: 'How long does delivery take?',
    questionSq: 'Sa zgjat dërgesa?',
    en: [
      'when will my order arrive',
      'delivery time',
      'how many days until it arrives',
      'when does it come',
      'how fast is delivery',
    ],
    sq: [
      'sa dite vonon porosia',
      'kur vjen porosia',
      'kur me vjen',
      'per sa dite vjen',
      'sa vonon me ardh',
      'a vjen neser',
      'koha e dergeses',
    ],
    answerEn:
      'Prishtina: usually the next working day.\nRest of Kosovo: 1 to 3 working days.\nWe call you before delivery to confirm the address and time.',
    answerSq:
      'Prishtinë: zakonisht ditën e ardhshme të punës.\nPjesa tjetër e Kosovës: 1 deri në 3 ditë pune.\nJu telefonojmë para dërgesës për të konfirmuar adresën dhe kohën.',
    link: '/pages/delivery',
    suggested: true,
  }),
  starter('delivery-where', {
    questionEn: 'Where do you deliver?',
    questionSq: 'Ku dërgoni?',
    en: [
      'do you deliver to my city',
      'do you ship to albania',
      'do you ship abroad',
      'international shipping',
      'ship to germany',
      'deliver to north macedonia',
    ],
    sq: [
      'a dergoni ne gjakove',
      'a dergoni ne qytetin tim',
      'a dergoni ne shqiperi',
      'a dergoni jashte kosoves',
      'dergoni ne peje prizren gjilan ferizaj mitrovice',
      'a dergoni ne gjermani',
      'a sillni ne shtepi',
    ],
    answerEn: 'We deliver across Kosovo.\nFor another country, please ask us first: {phone}.',
    answerSq:
      'Dërgojmë në gjithë Kosovën.\nPër një shtet tjetër, ju lutemi na pyetni më parë: {phone}.',
    link: '/pages/delivery',
  }),
  starter('delivery-call', {
    questionEn: 'Will you call me before delivery?',
    questionSq: 'A më telefononi para dërgesës?',
    en: ['does the courier call', 'can I choose the delivery time'],
    sq: ['a me thirrni para se me ardh', 'a thirr korrieri', 'a mund ta zgjedh oren e dergeses'],
    answerEn: 'Yes. We call you before delivery to confirm the address and the time.',
    answerSq: 'Po. Ju telefonojmë para dërgesës për të konfirmuar adresën dhe kohën.',
  }),
  starter('payment', {
    questionEn: 'How can I pay?',
    questionSq: 'Si mund të paguaj?',
    en: [
      'payment methods',
      'can I pay by card',
      'cash on delivery',
      'do you accept cards',
      'can I pay online',
    ],
    sq: [
      'si paguhet',
      'a mund te paguaj me kartele',
      'pagesa kur te vjen',
      'si mundem me pagu',
      'a pranoni kartela',
      'para ne dore',
      'a paguhet online',
      'menyrat e pageses',
    ],
    answerEn: 'You pay when the order arrives: {paymentMethods}.',
    answerSq: 'Paguani kur të vijë porosia: {paymentMethods}.',
    link: '/pages/delivery',
    suggested: true,
  }),
  starter('returns', {
    questionEn: 'Can I return an item?',
    questionSq: 'A mund ta kthej një artikull?',
    en: [
      'return policy',
      'how many days to return',
      'can I return it if I dont like it',
      'I want to send it back',
    ],
    sq: [
      'a mundem me kthy',
      'sa dite kam me e kthy',
      'kthimi i produktit',
      'dua ta kthej',
      'nese nuk me pelqen a kthehet',
    ],
    answerEn:
      'Yes, within 14 days of delivery, unworn, with all tags and in the original packaging.\nTailored or shortened items cannot be returned.',
    answerSq:
      'Po, brenda 14 ditëve nga dorëzimi, i pa veshur, me të gjitha etiketat dhe në paketimin origjinal.\nArtikujt e qepur ose të shkurtuar nuk kthehen.',
    link: '/pages/returns',
    suggested: true,
  }),
  starter('returns-how', {
    questionEn: 'How do I send a return?',
    questionSq: 'Si e bëj kthimin?',
    en: ['steps to return', 'where do I bring a return', 'return process'],
    sq: ['ku e sjell kthimin', 'hapat e kthimit', 'si behet kthimi'],
    answerEn: 'Contact us with your order number, or bring the item to the store.',
    answerSq: 'Na kontaktoni me numrin e porosisë ose sillni artikullin në dyqan.',
    link: '/pages/returns',
  }),
  starter('exchange', {
    questionEn: 'Can I exchange it for another size?',
    questionSq: 'A mund ta ndërroj me masë tjetër?',
    en: ['wrong size', 'it does not fit', 'change the size', 'swap size', 'too small or too big'],
    sq: [
      'dua ta nderroj masen',
      'nuk me rri mire',
      'me vjen i vogel',
      'me vjen i madh',
      'a nderrohet masa',
      'me nderru numrin',
    ],
    answerEn:
      'Yes, within 14 days of delivery, unworn and with all tags. Contact us with your order number or bring it to the store.',
    answerSq:
      'Po, brenda 14 ditëve nga dorëzimi, i pa veshur dhe me të gjitha etiketat. Na kontaktoni me numrin e porosisë ose sillni artikullin në dyqan.',
    link: '/pages/returns',
  }),
  starter('refund', {
    questionEn: 'How do I get my money back?',
    questionSq: 'Si i marr paratë mbrapsht?',
    en: ['refund', 'when do I get my refund'],
    sq: ['kthimi i parave', 'a mi ktheni paret', 'si i marr paret prapa', 'rimbursim'],
    answerEn: 'We refund in the way you paid, or exchange the item for another size.',
    answerSq:
      'I kthejmë paratë në mënyrën si keni paguar, ose e ndërrojmë artikullin me masë tjetër.',
    link: '/pages/returns',
  }),
  starter('track', {
    questionEn: 'Where is my order?',
    questionSq: 'Ku është porosia ime?',
    en: ['track my order', 'order status', 'follow my package', 'has my order been sent'],
    sq: [
      'ku mbeti porosia',
      'statusi i porosise',
      'gjurmo porosine',
      'a eshte nis porosia',
      'ku eshte pakoja',
      'me percjell porosine',
    ],
    answerEn:
      'Open Track order and enter your order number with the phone or email you ordered with.',
    answerSq:
      'Hapni faqen e gjurmimit dhe shkruani numrin e porosisë me telefonin ose email-in që keni përdorur.',
    link: '/track-order',
    suggested: true,
  }),
  starter('order-change', {
    questionEn: 'Can I change or cancel my order?',
    questionSq: 'A mund ta ndryshoj ose anuloj porosinë?',
    en: ['cancel order', 'change my address', 'I ordered by mistake', 'add something to my order'],
    sq: [
      'anuloj porosine',
      'me anulu porosine',
      'kam gabu adresen',
      'dua te ndryshoj porosine',
      'kam porosit gabimisht',
    ],
    answerEn: 'Contact us as soon as you can with your order number.\nPhone: {phone}.',
    answerSq: 'Na kontaktoni sa më shpejt me numrin e porosisë.\nTelefoni: {phone}.',
  }),
  starter('order-how', {
    questionEn: 'How do I order?',
    questionSq: 'Si të porosis?',
    en: ['how to buy', 'place an order', 'do I need an account to order', 'order without account'],
    sq: [
      'si blihet',
      'si me porosit',
      'si behet porosia',
      'a duhet llogari per me porosit',
      'dua te porosis',
    ],
    answerEn:
      'Choose the colour and size, add it to your bag and open checkout. You do not need an account.',
    answerSq:
      'Zgjidhni ngjyrën dhe masën, shtojeni në shportë dhe vazhdoni te porosia. Nuk keni nevojë për llogari.',
    link: '/shop',
  }),
  starter('confirmation', {
    questionEn: 'I did not get a confirmation email',
    questionSq: 'Nuk më ka ardhur email-i i konfirmimit',
    en: ['no email after order', 'did my order go through', 'was my order received'],
    sq: [
      'a u kry porosia',
      'a e keni pranu porosine',
      'nuk mora email',
      'a eshte regjistru porosia',
    ],
    answerEn:
      'Check your spam folder first. You can also see your order on Track order with its number.\nStill unsure? Call us: {phone}.',
    answerSq:
      'Shikoni fillimisht te spam. Porosinë mund ta shihni edhe te faqja e gjurmimit me numrin e saj.\nNuk jeni të sigurt? Na telefononi: {phone}.',
    link: '/track-order',
  }),
  starter('size-suits', {
    questionEn: 'Which size should I take?',
    questionSq: 'Cila masë më duhet?',
    en: [
      'size guide',
      'what size am I',
      'suit sizes',
      'jacket size chart',
      'help me choose a size',
    ],
    sq: [
      'cila mase me bon mu',
      'udhezuesi i masave',
      'cilin numer me marr',
      'masat e kostumeve',
      'tabela e masave',
      'nuk e di masen',
    ],
    answerEn:
      'For suits and jackets, measure your chest over a shirt:\n46 = 92 cm\n48 = 96 cm\n50 = 100 cm\n52 = 104 cm\n54 = 108 cm\n56 = 112 cm',
    answerSq:
      'Për kostume dhe xhaketa, matni gjoksin mbi këmishë:\n46 = 92 cm\n48 = 96 cm\n50 = 100 cm\n52 = 104 cm\n54 = 108 cm\n56 = 112 cm',
    link: '/pages/size-guide',
    suggested: true,
  }),
  starter('size-shirts', {
    questionEn: 'Which shirt size should I take?',
    questionSq: 'Cila masë e këmishës më duhet?',
    en: ['shirt size guide', 'collar size', 'shirt sizes in cm'],
    sq: ['masat e kemishave', 'masa e jakes', 'kemisha cila mase'],
    answerEn:
      'Measure around your collar:\nS = 37–38 cm\nM = 39–40 cm\nL = 41–42 cm\nXL = 43–44 cm',
    answerSq: 'Matni rreth jakës:\nS = 37–38 cm\nM = 39–40 cm\nL = 41–42 cm\nXL = 43–44 cm',
    link: '/pages/size-guide',
  }),
  starter('size-between', {
    questionEn: 'I am between two sizes',
    questionSq: 'Jam mes dy masave',
    en: ['between sizes', 'not sure about my size'],
    sq: ['mes dy numrave', 'nuk jam i sigurt per masen'],
    answerEn: 'Call us or visit the store and we will help you choose.\nPhone: {phone}.',
    answerSq:
      'Na telefononi ose vizitoni dyqanin dhe ju ndihmojmë të zgjidhni.\nTelefoni: {phone}.',
    link: '/pages/size-guide',
  }),
  starter('sold-out', {
    questionEn: 'My size is sold out',
    questionSq: 'Masa ime është shitur',
    en: ['when will it be back in stock', 'out of stock', 'notify me when available', 'restock'],
    sq: [
      'kur vjen prap ne stok',
      'nuk ka mase',
      'a do te vije prap',
      'me njoftoni kur te vjen',
      'eshte harxhu',
    ],
    answerEn:
      'On the product page, choose the sold-out size and leave your email. We write to you when it is back.',
    answerSq:
      'Te faqja e produktit, zgjidhni masën e shitur dhe lini email-in. Ju shkruajmë kur të kthehet.',
  }),
  starter('store', {
    questionEn: 'Where is the store?',
    questionSq: 'Ku ndodhet dyqani?',
    en: [
      'store address',
      'where is your shop',
      'location',
      'where are you located',
      'do you have a physical store',
    ],
    sq: [
      'ku e keni dyqanin',
      'adresa',
      'lokacioni',
      'ku gjendeni',
      'ku jeni',
      'a keni dyqan fizik',
      'ku ju gjej',
    ],
    answerEn: 'You will find us here: {address}.',
    answerSq: 'Na gjeni këtu: {address}.',
    link: '/pages/about',
    suggested: true,
  }),
  starter('hours', {
    questionEn: 'What are your opening hours?',
    questionSq: 'Cili është orari i punës?',
    en: ['when are you open', 'are you open on sunday', 'what time do you close', 'open today'],
    sq: [
      'orari',
      'deri kur jeni hapur',
      'kur hapeni',
      'kur mbylleni',
      'a punoni te dielen',
      'a jeni hapur sot',
    ],
    answerEn: 'The store is open {hours}.',
    answerSq: 'Dyqani është i hapur {hours}.',
  }),
  starter('try-on', {
    questionEn: 'Can I try it on in the store?',
    questionSq: 'A mund ta provoj në dyqan?',
    en: ['try before buying', 'fitting room'],
    sq: ['me provu ne dyqan', 'a mund ta provoj para se ta blej', 'prova'],
    answerEn: 'Yes. Come by, try it on and get a second opinion.\nAddress: {address}.',
    answerSq: 'Po. Ejani, provoni dhe merrni një mendim.\nAdresa: {address}.',
    link: '/pages/about',
  }),
  starter('phone', {
    questionEn: 'What is your phone number?',
    questionSq: 'Cili është numri i telefonit?',
    en: [
      'contact',
      'how can I contact you',
      'call you',
      'phone',
      'email address',
      'whatsapp',
      'viber',
    ],
    sq: [
      'kontakti',
      'si ju kontaktoj',
      'numri juaj',
      'a keni whatsapp',
      'a keni viber',
      'telefoni',
      'ku ju thirri',
    ],
    answerEn: 'Call us: {phone}.',
    answerSq: 'Na telefononi: {phone}.',
  }),
  starter('human', {
    questionEn: 'I want to talk to a person',
    questionSq: 'Dua të flas me një person',
    en: [
      'talk to a human',
      'speak to someone',
      'are you a robot',
      'customer service',
      'real person',
    ],
    sq: [
      'a je robot',
      'dua me fol me dike',
      'a ka njeri',
      'sherbimi i klientit',
      'me fol me punetor',
    ],
    answerEn: 'I am the automatic assistant of the shop. To talk to a person, call us: {phone}.',
    answerSq:
      'Unë jam asistenti automatik i dyqanit. Për të folur me një person, na telefononi: {phone}.',
  }),
  starter('custom', {
    questionEn: 'Can you make a suit to measure?',
    questionSq: 'A qepni kostume me porosi?',
    en: ['custom made', 'made to measure', 'bespoke suit', 'tailor made', 'design my own suit'],
    sq: ['kostum sipas mases', 'a qepni', 'rrobaqepes', 'me qep kostum', 'qepje me porosi'],
    answerEn:
      'Yes. Choose the garment, fabric and measurements online, and the tailor gives you the price.',
    answerSq: 'Po. Zgjidhni veshjen, materialin dhe masat online, dhe rrobaqepësi jua jep çmimin.',
    link: '/custom',
    suggested: true,
  }),
  starter('discount-code', {
    questionEn: 'Where do I enter a discount code?',
    questionSq: 'Ku e shkruaj kodin e zbritjes?',
    en: ['promo code', 'coupon', 'my code does not work', 'voucher'],
    sq: ['kodi promocional', 'kuponi', 'kodi nuk punon', 'a kam zbritje me kod'],
    answerEn: 'In your bag, before checkout. The discount shows in the total straight away.',
    answerSq: 'Në shportë, para porosisë. Zbritja shfaqet menjëherë në total.',
    link: '/cart',
  }),
  starter('password', {
    questionEn: 'I forgot my password',
    questionSq: 'Kam harruar fjalëkalimin',
    en: ['reset password', 'cannot log in', 'cannot sign in'],
    sq: [
      'kam harru fjalkalimin',
      'nuk mund te hyj',
      'ndrysho fjalekalimin',
      'passwordi',
      'nuk me hap llogaria',
    ],
    answerEn: 'Enter your email on the next page and we send you a link to set a new one.',
    answerSq: 'Shkruani email-in te faqja tjetër dhe ju dërgojmë një link për ta vendosur të ri.',
    link: '/forgot-password',
  }),
  starter('invoice', {
    questionEn: 'Can I get an invoice?',
    questionSq: 'A mund të marr faturë?',
    en: ['invoice', 'receipt', 'download my invoice'],
    sq: ['fatura', 'dua faturen', 'kupon fiskal'],
    answerEn:
      'Yes. Sign in, open your order and choose the invoice. If you ordered without an account, contact us with your order number.',
    answerSq:
      'Po. Hyni në llogari, hapni porosinë dhe zgjidhni faturën. Nëse keni porositur pa llogari, na kontaktoni me numrin e porosisë.',
    link: '/account/orders',
  }),
  starter('vat', {
    questionEn: 'Do prices include VAT?',
    questionSq: 'A e përfshijnë çmimet TVSH-në?',
    en: ['tax included', 'vat', 'extra costs'],
    sq: ['tvsh', 'a ka shtese cmimi', 'kosto shtese'],
    answerEn:
      'Yes. Prices are in euros and include VAT. The delivery fee is shown before you order.',
    answerSq:
      'Po. Çmimet janë në euro dhe përfshijnë TVSH-në. Pagesa për dërgesë shfaqet para porosisë.',
    link: '/pages/terms',
  }),
  starter('fabric', {
    questionEn: 'What is it made of and how do I wash it?',
    questionSq: 'Nga çfarë materiali është dhe si lahet?',
    en: ['fabric', 'material', 'washing instructions', 'dry clean', 'care'],
    sq: ['materiali', 'si lahet', 'pastrim kimik', 'pambuk apo lesh', 'mirembajtja'],
    answerEn:
      'Open the product and look under Fabric & care. If it is missing there, ask us: {phone}.',
    answerSq:
      'Hapni produktin dhe shikoni te materiali dhe kujdesi. Nëse mungon aty, na pyetni: {phone}.',
  }),
  starter('privacy', {
    questionEn: 'What do you do with my data?',
    questionSq: 'Çfarë bëni me të dhënat e mia?',
    en: ['privacy', 'delete my data', 'delete my account', 'is my information safe'],
    sq: ['privatesia', 'fshini te dhenat', 'fshij llogarine', 'a jane te sigurta te dhenat'],
    answerEn:
      'We keep only what we need to deliver your order and look after your account. You can ask us to see or delete it at any time.',
    answerSq:
      'Ruajmë vetëm atë që na duhet për ta dërguar porosinë dhe për ta mbajtur llogarinë tuaj. Mund të kërkoni t’i shihni ose t’i fshini në çdo kohë.',
    link: '/pages/privacy',
  }),
  starter('hello', {
    questionEn: 'Hello',
    questionSq: 'Përshëndetje',
    en: ['hi', 'hey', 'good morning', 'good evening', 'how are you'],
    sq: [
      'tung',
      'tungjatjeta',
      'miredita',
      'mirembrema',
      'miremengjes',
      'ckemi',
      'si jeni',
      'a ka kush',
    ],
    answerEn:
      'Hello! Ask me about products, sizes, delivery or returns. For example: “black suit size 50”.',
    answerSq:
      'Përshëndetje! Më pyetni për produkte, masa, dërgesë ose kthime. Për shembull: “kostum i zi 50”.',
  }),
  starter('thanks', {
    questionEn: 'Thank you',
    questionSq: 'Faleminderit',
    en: ['thanks', 'thx', 'great thank you', 'bye'],
    sq: ['flm', 'flm shume', 'rrofsh', 'ju falemnderoj', 'mirupafshim', 'naten e mire'],
    answerEn: 'You are welcome! I am here if you need anything else.',
    answerSq: 'Ju lutem! Jam këtu nëse ju duhet diçka tjetër.',
  }),
];
