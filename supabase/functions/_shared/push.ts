export type PushLocale = 'en' | 'uz' | 'ru';

export interface PushCopy {
  title: string;
  body: string;
}

type PushMessageKey = 'expiry15' | 'expiry5' | 'delete10' | 'priceDrop' | 'reengagement' | 'confirmAvailability' | 'reported';

const MESSAGES: Record<PushMessageKey, Record<PushLocale, PushCopy>> = {
  expiry15: {
    en: {
      title: 'Listing expiring soon',
      body: 'Your listing expires in 15 days — edit any detail to keep it active.',
    },
    uz: {
      title: "Eʼlon muddati tugamoqda",
      body: "Eʼloningiz 15 kun ichida tugaydi — faol saqlash uchun tahrirlang.",
    },
    ru: {
      title: 'Объявление скоро истекает',
      body: 'Срок объявления истекает через 15 дней — отредактируйте, чтобы продлить.',
    },
  },
  expiry5: {
    en: {
      title: 'Listing expiring soon',
      body: '5 days until your listing archives. A small edit resets the timer.',
    },
    uz: {
      title: "Eʼlon muddati tugamoqda",
      body: "5 kundan keyin eʼlon arxivlanadi. Kichik tahrir muddatni yangilaydi.",
    },
    ru: {
      title: 'Объявление скоро истекает',
      body: 'Через 5 дней объявление уйдёт в архив. Редактирование продлевает срок.',
    },
  },
  delete10: {
    en: {
      title: 'Listing will be deleted',
      body: "Your archived listing disappears in 10 days. Reactivate it or it's gone.",
    },
    uz: {
      title: "Eʼlon oʻchiriladi",
      body: "Arxivdagi eʼlon 10 kundan keyin yoʻqoladi. Qayta faollashtiring.",
    },
    ru: {
      title: 'Объявление будет удалено',
      body: 'Архивное объявление исчезнет через 10 дней. Активируйте снова.',
    },
  },
  reported: {
    en: {
      title: 'Your listing is hidden for review',
      body: 'Several people reported it. We will review it, and you can restore it for free if it is fine.',
    },
    uz: {
      title: 'Eʼlon tekshiruv uchun yashirildi',
      body: 'Bir necha foydalanuvchi shikoyat qildi. Biz koʻrib chiqamiz; muammo boʻlmasa, bepul tiklanadi.',
    },
    ru: {
      title: 'Объявление скрыто на проверку',
      body: 'На него пожаловались несколько человек. Мы проверим, и если всё в порядке, вернём бесплатно.',
    },
  },
  priceDrop: {
    en: {
      title: 'Price changed on a favorite',
      body: 'A listing you saved has a new price. Tap to view.',
    },
    uz: {
      title: 'Sevimlidagi narx oʻzgardi',
      body: 'Saqlagan eʼloningiz narxi yangilandi. Koʻrish uchun bosing.',
    },
    ru: {
      title: 'Изменилась цена в избранном',
      body: 'У сохранённого объявления новая цена. Нажмите, чтобы открыть.',
    },
  },
  confirmAvailability: {
    en: {
      title: 'Is your property still available?',
      body: 'Tap to confirm in one step. Buyers see when a listing was last confirmed.',
    },
    uz: {
      title: 'Obyektingiz hali ham mavjudmi?',
      body: "Bir bosishda tasdiqlang. Xaridorlar eʼlon qachon tasdiqlanganini koʻradi.",
    },
    ru: {
      title: 'Объект ещё актуален?',
      body: 'Подтвердите в одно нажатие. Покупатели видят, когда объявление подтверждали в последний раз.',
    },
  },
  reengagement: {
    en: {
      title: 'New listings on the map',
      body: "See what's new on the map.",
    },
    uz: {
      title: 'Xaritada yangi eʼlonlar',
      body: 'Xaritada yangiliklarni koʻring.',
    },
    ru: {
      title: 'Новые объявления на карте',
      body: 'Посмотрите новинки на карте.',
    },
  },
};

export function getPushCopy(key: PushMessageKey, locale: string | null | undefined): PushCopy {
  const base = (locale?.split('-')[0] ?? 'en') as PushLocale;
  const bucket = MESSAGES[key];
  return bucket[base] ?? bucket.en;
}

export interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  sound?: 'default';
  channelId?: string;
  data?: Record<string, string>;
}

export async function sendExpoPush(messages: ExpoPushMessage[]): Promise<void> {
  if (messages.length === 0) return;

  const chunks: ExpoPushMessage[][] = [];
  for (let i = 0; i < messages.length; i += 100) {
    chunks.push(messages.slice(i, i + 100));
  }

  for (const chunk of chunks) {
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(chunk),
    });

    if (!res.ok) {
      const text = await res.text();
      console.error('Expo push failed:', res.status, text);
    }
  }
}
