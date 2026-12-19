// 📁 public/js/locale.js

export const supported = ['ru', 'en', 'sr'];

// On the first visit pick the language from the browser: Russian for
// ru/uk/be, Serbian for the Serbo-Croatian family, English otherwise.
function detectLang() {
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const raw of langs) {
    const code = String(raw || '')
      .toLowerCase()
      .split('-')[0];
    if (['ru', 'uk', 'be'].includes(code)) return 'ru';
    if (['sr', 'hr', 'bs', 'sh', 'cnr'].includes(code)) return 'sr';
    if (code === 'en') return 'en';
  }
  return 'en';
}

function readStoredLang() {
  try {
    return localStorage.getItem('lang');
  } catch {
    return null;
  }
}

let currentLang = readStoredLang();
if (!supported.includes(currentLang)) currentLang = detectLang();
document.documentElement.lang = currentLang;

export function getCurrentLang() {
  return currentLang;
}

export function changeLang(lang) {
  if (!supported.includes(lang)) return;
  currentLang = lang;
  document.documentElement.lang = lang;
  try {
    localStorage.setItem('lang', lang);
  } catch {
    // Private mode: the choice lasts until the page is closed.
  }
}

export const locales = {
  ru: {
    meta: {
      siteTitle: 'alxemilla — вязаная одежда и описания',
      siteDescription:
        'Вязаная одежда ручной работы из мохера и описания для вязания от дизайнера alxemilla. Доставка по Белграду и почтой.',
      notFound: 'Товар не найден',
    },
    common: {
      loading: 'Загрузка…',
      loadError:
        'Не удалось загрузить данные. Проверьте соединение и попробуйте ещё раз.',
      retry: 'Попробовать снова',
      menu: 'Меню',
      close: 'Закрыть',
      language: 'Язык',
      photo: 'фото {n}',
    },
    about: {
      text: `Привет =)

Я дизайнер вязаной одежды с образованием архитектора,
поэтому стремлюсь создавать структурированные, сдержанные,
но при этом изысканные модели.

Если у вас есть любые вопросы — пишите мне на почту:
alxemilla@gmail.com`,
    },
    menu: {
      all: 'Все товары',
      clothing: 'Одежда',
      bags: 'Сумки',
      accessories: 'Аксессуары',
      pattern: 'Описания',
      about: 'Обо мне',
      delivery: 'Доставка',
    },
    delivery: {
      text: `После оформления заказа на товар с размером в наличии, вам на почту придет подтверждение и сообщение о стоимости и примерных сроках доставки. Отправка возможна в день заказа.
Доставка по Белграду в тот же день.
Оплата одежды наличными / переводом по номеру карты / перевод по номеру телефона для рублевых переводов по курсу гугла.
Описания оплачиваются только через PayPal: после подтверждения заказа мы пришлём запрос на оплату на ваш email. Если у вас нет аккаунта PayPal, его можно бесплатно создать при оплате и привязать к нему банковскую карту. Извините, другие способы оплаты описаний пока недоступны.

Вещи под заказ могут отличаться от тех, что на фото, по составу и цвету пряжи и потребуют времени на изготовление необходимого размера. К примеру, кардиган займет 3–4 недели на изготовление и отправку, жилет — 1 неделю. Цвет и состав пряжи обговаривается с заказчиком после 50% предоплаты.`,
    },
    product: {
      buy: 'КУПИТЬ',
      download: 'СКАЧАТЬ',
      free: 'Бесплатно',
      back: '← Назад',
      materials: 'Материалы',
      sizeChart: 'Размерная сетка',
      description: 'Описание',
      productInfo: 'Информация о товаре',
      inStock: 'В наличии: {count}',
      outOfStockForSize: 'Нет в наличии',
      preorder: 'ПРЕДЗАКАЗ',
      color: 'Цвет',
      colors: {
        black: 'Чёрный',
        peach: 'Персиковый',
        grey: 'Серый',
        aqua_blue: 'Аквамарин',
      },
    },
    order: {
      title: 'Оформление заказа',
      preorderTitle: 'Оформление предзаказа',
      size: 'Размер',
      name: 'Имя',
      email: 'Email',
      comment: 'Комментарий',
      confirm: 'ПОДТВЕРДИТЬ ЗАКАЗ',
      confirmPreorder: 'ПОДТВЕРДИТЬ ПРЕДЗАКАЗ',
      thanksTitle: 'Спасибо за заказ!',
      thanksBody: 'Ваш заказ №{id} принят. Ожидайте письма с деталями на ваш Email.',
      paymentTitle: 'Оплата через PayPal',
      paymentNote:
        'После подтверждения заказа мы пришлём запрос на оплату через PayPal на ваш email. Если у вас нет аккаунта PayPal, его можно бесплатно создать при оплате и привязать к нему банковскую карту.',
      paymentSorry: 'Извините, другие способы оплаты пока недоступны.',
      thanksPayment:
        'Запрос на оплату через PayPal придёт на ваш email после того, как мы проверим заказ. Если у вас нет PayPal, аккаунт можно бесплатно создать при оплате.',
      backToProducts: 'Вернуться к товарам',
      nameError: 'Пожалуйста, введите имя',
      emailError: 'Пожалуйста, введите корректный E-mail',
      commentError: 'Пожалуйста, оставьте комментарий',
      sizeError: 'Пожалуйста, выберите размер',
      captchaError: 'Пожалуйста, подтвердите капчу',
      captchaLoading: 'Проверка ещё загружается…',
      captchaLoadError: 'Не удалось загрузить проверку. Обновите страницу.',
      submitError: 'Произошла ошибка при отправке заказа. Попробуйте ещё раз.',
    },
  },
  en: {
    meta: {
      siteTitle: 'alxemilla — knitwear and knitting patterns',
      siteDescription:
        'Handmade mohair knitwear and knitting patterns by designer alxemilla. Delivery in Belgrade and by post.',
      notFound: 'Product not found',
    },
    common: {
      loading: 'Loading…',
      loadError: 'Could not load the data. Check your connection and try again.',
      retry: 'Try again',
      menu: 'Menu',
      close: 'Close',
      language: 'Language',
      photo: 'photo {n}',
    },
    about: {
      text: `Hi =)

I’m a knitwear designer with a degree in architecture,
so I aim to make structured, simple looking but sophisticated designs.

If you have questions of any kind - please contact me by email:
alxemilla@gmail.com`,
    },
    menu: {
      all: 'All products',
      clothing: 'Clothing',
      bags: 'Bags',
      accessories: 'Accessories',
      pattern: 'Patterns',
      about: 'About',
      delivery: 'Delivery',
    },
    delivery: {
      text: `After placing an order for an item in stock, you’ll receive a confirmation and details about delivery cost and estimated timing by email. Same-day shipping is possible.
Delivery within Belgrade — same day.
Clothing: payment in cash / bank transfer / phone number transfer (for RUB transfers at Google exchange rate).
Patterns are paid via PayPal only: once we confirm your order, we'll send a payment request to your email. If you don't have a PayPal account, you can create one for free when paying and link your bank card to it. We're sorry, other payment methods for patterns aren't available yet.

Made-to-order items may differ in composition and color from the photo and require production time in your selected size. For example, a cardigan takes 3–4 weeks to produce and ship, a vest — about 1 week. Yarn color and composition are discussed with the customer after a 50% prepayment.`,
    },
    product: {
      buy: 'BUY',
      download: 'DOWNLOAD',
      free: 'Free',
      back: '← Back',
      materials: 'Materials',
      sizeChart: 'Size Chart',
      description: 'Description',
      productInfo: 'Product Information',
      inStock: 'In stock: {count}',
      outOfStockForSize: 'Out of stock',
      preorder: 'PREORDER',
      color: 'Color',
      colors: {
        black: 'Black',
        peach: 'Peach',
        grey: 'Grey',
        aqua_blue: 'Aqua Blue',
      },
    },
    order: {
      title: 'Checkout',
      preorderTitle: 'Preorder checkout',
      size: 'Size',
      name: 'Name',
      email: 'Email',
      comment: 'Comment',
      confirm: 'PLACE ORDER',
      confirmPreorder: 'PLACE PREORDER',
      thanksTitle: 'Thank you!',
      thanksBody: "Your order №{id} has been received. You'll get an email shortly.",
      paymentTitle: 'Payment via PayPal',
      paymentNote:
        "Once we confirm your order, we'll send a PayPal payment request to your email. If you don't have a PayPal account, you can create one for free when paying and link your bank card to it.",
      paymentSorry: "We're sorry, other payment methods aren't available yet.",
      thanksPayment:
        "A PayPal payment request will arrive in your email once we've checked the order. If you don't have PayPal, you can create an account for free when paying.",
      backToProducts: 'Back to products',
      nameError: 'Please enter your name',
      emailError: 'Please enter a valid email address',
      commentError: 'Please enter a comment',
      sizeError: 'Please choose a size',
      captchaError: 'Please complete the captcha',
      captchaLoading: 'The verification is still loading…',
      captchaLoadError: 'The verification could not load. Please refresh the page.',
      submitError: 'An error occurred while submitting the order. Please try again.',
    },
  },
  sr: {
    meta: {
      siteTitle: 'alxemilla — pletena odeća i opisi za pletenje',
      siteDescription:
        'Ručno pletena odeća od mohera i opisi za pletenje dizajnerke alxemilla. Dostava u Beogradu i poštom.',
      notFound: 'Proizvod nije pronađen',
    },
    common: {
      loading: 'Učitavanje…',
      loadError: 'Podaci nisu učitani. Proverite vezu i pokušajte ponovo.',
      retry: 'Pokušaj ponovo',
      menu: 'Meni',
      close: 'Zatvori',
      language: 'Jezik',
      photo: 'fotografija {n}',
    },
    about: {
      text: `Zdravo =)

Ja sam dizajner pletene garderobe sa diplomom iz arhitekture,
pa težim da pravim strukturirane, jednostavnog izgleda
ali sofisticirane kreacije.

Ako imate bilo kakvih pitanja – slobodno mi se obratite
putem email-a:
alxemilla@gmail.com`,
    },
    menu: {
      all: 'Svi proizvodi',
      clothing: 'Odeća',
      bags: 'Torbe',
      accessories: 'Aksesoarije',
      pattern: 'Opisi',
      about: 'O meni',
      delivery: 'Dostava',
    },
    delivery: {
      text: `Nakon porudžbine artikla koji je na stanju, dobićete potvrdu i informacije o ceni i okvirnom roku isporuke putem e-pošte. Slanje je moguće istog dana.
Dostava u Beogradu — istog dana.
Odeća se plaća gotovinom / uplatom na broj kartice / uplatom na broj telefona za rublje po Google kursu.
Opisi se plaćaju samo preko PayPal-a: kada potvrdimo porudžbinu, poslaćemo vam zahtev za plaćanje na e-poštu. Ako nemate PayPal nalog, možete ga besplatno napraviti prilikom plaćanja i povezati sa bankovnom karticom. Izvinite, drugi načini plaćanja opisa za sada nisu dostupni.

Proizvodi po porudžbini mogu se razlikovati od onih na fotografiji po sastavu i boji prediva i zahtevaju vreme za izradu u željenoj veličini. Na primer, kardigan zahteva 3–4 nedelje za izradu i slanje, prsluk — oko 1 nedelju. Boja i sastav prediva dogovaraju se sa kupcem nakon 50% avansa.`,
    },
    product: {
      buy: 'KUPITI',
      download: 'Preuzmi',
      free: 'Besplatno',
      back: '← Nazad',
      materials: 'Materijali',
      sizeChart: 'Tabela veličina',
      description: 'Opis',
      productInfo: 'Informacije o proizvodu',
      inStock: 'Na stanju: {count}',
      outOfStockForSize: 'Nema na stanju',
      preorder: 'PREDNARUDŽBINA',
      color: 'Boja',
      colors: {
        black: 'Crni',
        peach: 'Boja breskve',
        grey: 'Sivi',
        aqua_blue: 'Tirkizno Plava',
      },
    },
    order: {
      title: 'Porudžbina',
      preorderTitle: 'Prednarudžbina',
      size: 'Veličina',
      name: 'Ime',
      email: 'E-pošta',
      comment: 'Komentar',
      confirm: 'POTVRDI PORUDŽBINU',
      confirmPreorder: 'POTVRDI PREDNARUDŽBINU',
      thanksTitle: 'Hvala na porudžbini!',
      thanksBody: 'Vaša porudžbina №{id} je primljena. Očekujte mejl sa detaljima.',
      paymentTitle: 'Plaćanje preko PayPal-a',
      paymentNote:
        'Kada potvrdimo porudžbinu, poslaćemo vam zahtev za plaćanje preko PayPal-a na e-poštu. Ako nemate PayPal nalog, možete ga besplatno napraviti prilikom plaćanja i povezati sa bankovnom karticom.',
      paymentSorry: 'Izvinite, drugi načini plaćanja za sada nisu dostupni.',
      thanksPayment:
        'Zahtev za plaćanje preko PayPal-a stići će na vašu e-poštu kada proverimo porudžbinu. Ako nemate PayPal, nalog možete besplatno napraviti prilikom plaćanja.',
      backToProducts: 'Povratak na proizvode',
      nameError: 'Unesite ime',
      emailError: 'Unesite ispravnu e-poštu',
      commentError: 'Unesite komentar',
      sizeError: 'Izaberite veličinu',
      captchaError: 'Molimo potvrdite kapču',
      captchaLoading: 'Provera se još učitava…',
      captchaLoadError: 'Provera nije učitana. Osvežite stranicu.',
      submitError:
        'Došlo je do greške prilikom slanja porudžbine. Molimo pokušajte ponovo.',
    },
  },
};

export function t(path, params) {
  const lang = getCurrentLang();
  let str = path.split('.').reduce((o, k) => o && o[k], locales[lang]);
  if (typeof str !== 'string' || !params) return str;
  return str.replace(/\{(\w+)\}/g, (_, key) => params[key] ?? `{${key}}`);
}
export function tColor(name) {
  if (!name) return '';
  const lang = getCurrentLang();
  const dict = locales?.[lang]?.product?.colors || {};
  // Без учёта регистра: ищет перевод для любого написания ('Black', 'black' и т.д.)
  const key = Object.keys(dict).find(
    (k) => k.toLowerCase() === String(name).toLowerCase(),
  );
  return key ? dict[key] : name; // Если нет перевода — вернуть как есть
}
export function tFormat(path, params = {}) {
  const template = t(path);
  if (!template || typeof template !== 'string') return template;
  return template.replace(/\{(\w+)\}/g, (_, k) =>
    params[k] !== undefined ? params[k] : `{${k}}`,
  );
}
