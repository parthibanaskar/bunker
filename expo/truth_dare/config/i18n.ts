export type PartyLang = "en" | "hi" | "bn";

export interface PartyStrings {
  homeTagline: string;
  playNow: string;
  packsLabel: string;
  settingsLabel: string;
  customCardsLabel: string;
  playersHeader: string;
  startGame: string;
  spinBottle: string;
  chooseTruth: string;
  chooseDare: string;
  mysteryCard: string;
  done: string;
  skip: string;
  notComfortable: string;
  doubleDare: string;
  lieDetector: string;
  groupVote: string;
  playAgain: string;
  changeMode: string;
  shareRecap: string;
}

export const PARTY_I18N: Readonly<Record<PartyLang, PartyStrings>> = {
  en: {
    homeTagline: "Bold confessions, fearless dares & group chaos",
    playNow: "Play Party",
    packsLabel: "Card Packs",
    settingsLabel: "Settings",
    customCardsLabel: "Custom Cards",
    playersHeader: "Party Crew (2–12 Players)",
    startGame: "Step Into the Ring",
    spinBottle: "Spin the Bottle",
    chooseTruth: "Truth",
    chooseDare: "Dare",
    mysteryCard: "Mystery Card",
    done: "Done!",
    skip: "Skip",
    notComfortable: "Not comfortable",
    doubleDare: "Double Dare Twist",
    lieDetector: "Truth or Bluff?",
    groupVote: "Tap to Vote",
    playAgain: "Play Again",
    changeMode: "Change Mode",
    shareRecap: "Share Memory Recap",
  },
  hi: {
    homeTagline: "बेबाक राज़, मज़ेदार डेयर और पार्टी धमाल",
    playNow: "खेल शुरू करें",
    packsLabel: "कार्ड पैक",
    settingsLabel: "सेटिंग्स",
    customCardsLabel: "कस्टम कार्ड",
    playersHeader: "खिलाड़ी जोड़ें (2–12)",
    startGame: "गेम टेबल पर जाएँ",
    spinBottle: "बोतल घुमाएँ",
    chooseTruth: "सत्य (Truth)",
    chooseDare: "डेयर (Dare)",
    mysteryCard: "मिस्ट्री कार्ड",
    done: "हो गया!",
    skip: "स्किप करें",
    notComfortable: "कम्फर्टेबल नहीं हूँ",
    doubleDare: "डबल डेयर ट्विस्ट",
    lieDetector: "सच या झूठ?",
    groupVote: "वोट करें",
    playAgain: "फिर से खेलें",
    changeMode: "मोड बदलें",
    shareRecap: "मेमोरी रीकैप शेयर करें",
  },
  bn: {
    homeTagline: "সাহসী স্বীকারোক্তি, দারুণ ডেয়ার ও আড্ডা",
    playNow: "খেলা শুরু করুন",
    packsLabel: "কার্ড প্যাক",
    settingsLabel: "সেটিংস",
    customCardsLabel: "কাস্টম কার্ড",
    playersHeader: "খেলোয়াড় যোগ করুন (২–১২)",
    startGame: "গেম টেবিলে চলুন",
    spinBottle: "বোতল ঘোরান",
    chooseTruth: "ট্রুথ (Truth)",
    chooseDare: "ডেয়ার (Dare)",
    mysteryCard: "মিস্ট্রি কার্ড",
    done: "সম্পন্ন!",
    skip: "স্কিপ",
    notComfortable: "স্বস্তি বোধ করছি না",
    doubleDare: "ডাবল ডেয়ার টুইস্ট",
    lieDetector: "সত্য নাকি মিথ্যা?",
    groupVote: "ভোট দিন",
    playAgain: "আবার খেলুন",
    changeMode: "মোড বদলান",
    shareRecap: "মেমোরি রিক্যাপ শেয়ার করুন",
  },
};
