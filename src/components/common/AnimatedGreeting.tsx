import React, { useState, useEffect } from 'react';
import { useLocalization } from '../../context/AbpContext';

interface GreetingSet {
  tr: string;
  en: string;
  ru: string;
  es: string;
  fr: string;
  de: string;
  it: string;
  ja: string;
}

const GREETINGS_BY_TIME: Record<'morning' | 'afternoon' | 'evening' | 'night', GreetingSet> = {
  morning: {
    tr: 'Günaydın',
    en: 'Good Morning',
    ru: 'Доброе утро',
    es: 'Buenos Días',
    fr: 'Bonjour',
    de: 'Guten Morgen',
    it: 'Buongiorno',
    ja: 'おはようございます',
  },
  afternoon: {
    tr: 'İyi Günler',
    en: 'Good Afternoon',
    ru: 'Добрый день',
    es: 'Buenas Tardes',
    fr: 'Bon Après-midi',
    de: 'Guten Tag',
    it: 'Buon Pomeriggio',
    ja: 'こんにちは',
  },
  evening: {
    tr: 'İyi Akşamlar',
    en: 'Good Evening',
    ru: 'Добрый вечер',
    es: 'Buenas Noches',
    fr: 'Bonsoir',
    de: 'Guten Abend',
    it: 'Buona Sera',
    ja: 'こんばんは',
  },
  night: {
    tr: 'İyi Geceler',
    en: 'Good Night',
    ru: 'Доброй ночи',
    es: 'Buenas Noches',
    fr: 'Bonne Nuit',
    de: 'Gute Nacht',
    it: 'Buona Notte',
    ja: 'おやすみなさい',
  },
};

function getTimeOfDay(): 'morning' | 'afternoon' | 'evening' | 'night' {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  if (hour >= 18 && hour < 22) return 'evening';
  return 'night';
}

export const AnimatedGreeting: React.FC = () => {
  const { currentLanguage } = useLocalization();
  const timeOfDay = getTimeOfDay();
  const greetingSet = GREETINGS_BY_TIME[timeOfDay];

  // Target greeting based on active app language
  const targetGreeting =
    greetingSet[currentLanguage as keyof GreetingSet] || greetingSet.tr;

  // List of rapid greetings to cycle through before settling
  const sequence = [
    greetingSet.ja,
    greetingSet.es,
    greetingSet.fr,
    greetingSet.de,
    greetingSet.it,
    greetingSet.en,
    greetingSet.ru,
    greetingSet.tr,
    targetGreeting,
  ];

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [isFading, setIsFading] = useState(false);

  useEffect(() => {
    setIsFinished(false);
    setCurrentIndex(0);
    let step = 0;
    const totalSteps = sequence.length - 1;

    // Smoother, comfortable flip animation (240ms interval)
    const interval = setInterval(() => {
      step++;
      if (step <= totalSteps) {
        setIsFading(true);
        setTimeout(() => {
          setCurrentIndex(step);
          setIsFading(false);
        }, 80);
      } else {
        clearInterval(interval);
        setIsFinished(true);
      }
    }, 240);

    return () => clearInterval(interval);
  }, [currentLanguage]);

  const displayGreeting = isFinished ? targetGreeting : sequence[currentIndex];

  return (
    <span
      style={{
        display: 'inline-block',
        transition: 'all 0.12s cubic-bezier(0.16, 1, 0.3, 1)',
        transform: isFading ? 'translateY(-6px) scale(0.96)' : 'translateY(0) scale(1)',
        opacity: isFading ? 0.3 : 1,
        filter: isFading ? 'blur(1px)' : 'none',
      }}
    >
      {displayGreeting}
    </span>
  );
};

export default AnimatedGreeting;
