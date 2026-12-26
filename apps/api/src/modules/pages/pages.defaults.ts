import type { InfoPageSlug } from './pages.schemas.js';

interface PageText {
  titleEn: string;
  titleSq: string;
  bodyEn: string;
  bodySq: string;
}

/** Built-in texts shown until someone edits the page in Admin > Pages. */
export const DEFAULT_PAGES: Record<InfoPageSlug, PageText> = {
  about: {
    titleEn: 'About Rosseti',
    titleSq: 'Rreth Rosseti',
    bodyEn: `Rosseti is a menswear house in Prishtina for suits, tuxedos, shirts and everything that finishes a sharp look.

## Our store
Visit us at Albi Mall, Kati III. Try on, get a second opinion and leave with the right fit.

## What we care about
- Clean cuts and good fabrics
- Honest advice on fit and size
- Fast delivery across Kosovo`,
    bodySq: `Rosseti është shtëpi e veshjeve për meshkuj në Prishtinë: kostume, smokingje, këmisha dhe gjithçka që e plotëson një paraqitje elegante.

## Dyqani ynë
Na vizitoni në Albi Mall, Kati III. Provoni, merrni një mendim dhe largohuni me masën e duhur.

## Çfarë na intereson
- Prerje të pastra dhe materiale cilësore
- Këshilla të sinqerta për masën
- Dërgesë e shpejtë në gjithë Kosovën`,
  },
  delivery: {
    titleEn: 'Delivery & payment',
    titleSq: 'Dërgesa dhe pagesa',
    bodyEn: `We deliver across Kosovo. The delivery fee and any free-delivery threshold are shown in your bag before you order.

## How long it takes
- Prishtina: usually the next working day
- Rest of Kosovo: 1 to 3 working days

## Paying
- Cash on delivery
- Card on delivery: the courier brings a card terminal

We call you before delivery to confirm the address and time.`,
    bodySq: `Dërgojmë në gjithë Kosovën. Pagesa për dërgesë dhe kufiri për dërgesë falas shfaqen në shportë para porosisë.

## Sa zgjat
- Prishtinë: zakonisht ditën e ardhshme të punës
- Pjesa tjetër e Kosovës: 1 deri në 3 ditë pune

## Pagesa
- Para në dorë në dorëzim
- Me kartelë në dorëzim: korrieri sjell POS

Ju telefonojmë para dërgesës për të konfirmuar adresën dhe kohën.`,
  },
  returns: {
    titleEn: 'Returns & exchanges',
    titleSq: 'Kthimet dhe ndërrimet',
    bodyEn: `Changed your mind or need another size? You can return or exchange an item within 14 days of delivery.

## Conditions
- Unworn, with all tags attached
- In its original packaging
- Tailored or shortened items cannot be returned

## How
Contact us with your order number, or bring the item to the store. We refund in the way you paid, or exchange it for another size.`,
    bodySq: `Keni ndërruar mendje ose ju duhet masë tjetër? Mund ta ktheni ose ndërroni artikullin brenda 14 ditëve nga dorëzimi.

## Kushtet
- I pa veshur, me të gjitha etiketat
- Në paketimin origjinal
- Artikujt e qepur ose të shkurtuar nuk kthehen

## Si
Na kontaktoni me numrin e porosisë ose sillni artikullin në dyqan. Kthejmë paratë në mënyrën si keni paguar, ose e ndërrojmë me masë tjetër.`,
  },
  'size-guide': {
    titleEn: 'Size guide',
    titleSq: 'Udhëzuesi i masave',
    bodyEn: `Suit and jacket sizes follow European sizing. Measure over a shirt, keeping the tape level and snug.

## Jackets and suits
- 46: chest 92 cm
- 48: chest 96 cm
- 50: chest 100 cm
- 52: chest 104 cm
- 54: chest 108 cm
- 56: chest 112 cm

## Shirts
- S: collar 37–38 cm
- M: collar 39–40 cm
- L: collar 41–42 cm
- XL: collar 43–44 cm

Between two sizes? Call us or visit the store and we will help you choose.`,
    bodySq: `Masat e kostumeve dhe xhaketave ndjekin masat evropiane. Matni mbi këmishë, me metrin drejt dhe të puthitur.

## Xhaketa dhe kostume
- 46: gjoksi 92 cm
- 48: gjoksi 96 cm
- 50: gjoksi 100 cm
- 52: gjoksi 104 cm
- 54: gjoksi 108 cm
- 56: gjoksi 112 cm

## Këmisha
- S: jaka 37–38 cm
- M: jaka 39–40 cm
- L: jaka 41–42 cm
- XL: jaka 43–44 cm

Jeni mes dy masave? Na telefononi ose vizitoni dyqanin dhe ju ndihmojmë të zgjidhni.`,
  },
  privacy: {
    titleEn: 'Privacy',
    titleSq: 'Privatësia',
    bodyEn: `We only collect what we need to deliver your order and look after your account.

## What we keep
- Your name, phone, address and email, to deliver and to tell you about your order
- Your orders, so you can see them in your account
- Your password only as a secure hash
- If you allow it in the cookie settings: the last products you viewed, kept on your device to suggest similar ones, and visit totals that don't say who you are
- Chat questions we could not answer, without email addresses or phone numbers, for 90 days. Google's Gemini may read a question to understand it

## What we never do
- Sell or share your details for advertising
- Store your card details

You can ask us to see or delete your data at any time.`,
    bodySq: `Mbledhim vetëm atë që na duhet për ta dërguar porosinë dhe për ta mbajtur llogarinë tuaj.

## Çfarë ruajmë
- Emrin, telefonin, adresën dhe email-in, për dërgesën dhe njoftimet për porosinë
- Porositë tuaja, që t'i shihni në llogari
- Fjalëkalimin vetëm si hash të sigurt
- Nëse e lejoni te cilësimet e cookies: produktet e fundit që keni parë, të ruajtura në pajisjen tuaj për t'ju sugjeruar të ngjashme, dhe numrin e vizitave pa treguar kush jeni
- Pyetjet në bisedë që nuk dinim t'u përgjigjeshim, pa email apo numër telefoni, për 90 ditë. Gemini i Google mund ta lexojë një pyetje për ta kuptuar

## Çfarë nuk bëjmë kurrë
- Nuk i shesim apo ndajmë të dhënat për reklama
- Nuk ruajmë të dhënat e kartelës

Mund të kërkoni t'i shihni ose t'i fshini të dhënat tuaja në çdo kohë.`,
  },
  terms: {
    titleEn: 'Terms of sale',
    titleSq: 'Kushtet e shitjes',
    bodyEn: `These terms apply to orders placed on this site with Rosseti – 1 SH.P.K., Prishtina.

## Orders
An order is confirmed once we accept it. If an item turns out to be unavailable, we tell you and you do not pay for it.

## Prices
Prices are in euros and include VAT. The delivery fee is shown before you order.

## Returns
See Returns & exchanges for how to return or exchange an item.`,
    bodySq: `Këto kushte vlejnë për porositë e bëra në këtë faqe me Rosseti – 1 SH.P.K., Prishtinë.

## Porositë
Porosia konfirmohet kur e pranojmë. Nëse një artikull nuk është në dispozicion, ju njoftojmë dhe nuk paguani për të.

## Çmimet
Çmimet janë në euro dhe përfshijnë TVSH-në. Pagesa për dërgesë shfaqet para porosisë.

## Kthimet
Shihni Kthimet dhe ndërrimet për si ta ktheni ose ndërroni një artikull.`,
  },
};
