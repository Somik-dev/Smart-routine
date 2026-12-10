const officialBase = "https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-kurigramgc-college";

export const siteImageSlots = [
  {
    key: "collegeLogo",
    label: "কলেজের লোগো",
    description: "হেডার ও লগইন পেজে ব্যবহৃত লোগো",
    defaultUrl: "https://kurigramgc.college.gov.bd/site-assets/images/logo.png",
    defaultAlt: "কুড়িগ্রাম সরকারি কলেজের লোগো",
  },
  {
    key: "homeHero",
    label: "হোমপেজের প্রধান ছবি",
    description: "প্রধান hero carousel-এর প্রথম ছবি",
    defaultUrl: `${officialBase}/2026/9/4782d183-c636-4337-a68c-393ba36799ee.jpg`,
    defaultAlt: "কুড়িগ্রাম সরকারি কলেজ প্রাঙ্গণে শিক্ষার্থীদের সমাবেশ",
  },
  {
    key: "learning",
    label: "শিক্ষা ও কার্যক্রম",
    description: "শিক্ষার্থী কার্যক্রম বিভাগের ছবি",
    defaultUrl: `${officialBase}/2024/12/996087afdd0e4c8e8277a7a066158e3b.jpg`,
    defaultAlt: "কুড়িগ্রাম সরকারি কলেজে শিক্ষার্থীদের পুরস্কার প্রদান",
  },
  {
    key: "community",
    label: "কলেজ জীবন",
    description: "কলেজ জীবনের ছবি",
    defaultUrl: `${officialBase}/2026/9/3e856119-ef28-4263-8cd0-63e6efa04d11.jpg`,
    defaultAlt: "কুড়িগ্রাম সরকারি কলেজের শিক্ষার্থী কার্যক্রম",
  },
  { key: "heroSecond", label: "হিরো স্লাইড ২", description: "প্রধান ছবির carousel-এর দ্বিতীয় ছবি", defaultUrl: `${officialBase}/2024/12/996087afdd0e4c8e8277a7a066158e3b.jpg`, defaultAlt: "কুড়িগ্রাম সরকারি কলেজে শিক্ষার্থীদের পুরস্কার প্রদান" },
  { key: "heroThird", label: "হিরো স্লাইড ৩", description: "প্রধান ছবির carousel-এর তৃতীয় ছবি", defaultUrl: `${officialBase}/2026/9/3e856119-ef28-4263-8cd0-63e6efa04d11.jpg`, defaultAlt: "কুড়িগ্রাম সরকারি কলেজের শিক্ষার্থী কার্যক্রম" },
  { key: "about", label: "কলেজ পরিচিতি", description: "About ও পরিচিতি বিভাগের ছবি", defaultUrl: `${officialBase}/2026/9/4782d183-c636-4337-a68c-393ba36799ee.jpg`, defaultAlt: "কুড়িগ্রাম সরকারি কলেজ প্রাঙ্গণে শিক্ষার্থীদের সমাবেশ" },
  { key: "campus", label: "ক্যাম্পাস feature", description: "ক্যাম্পাস পরিচিতি বিভাগের ছবি", defaultUrl: `${officialBase}/2026/9/3e856119-ef28-4263-8cd0-63e6efa04d11.jpg`, defaultAlt: "কুড়িগ্রাম সরকারি কলেজের শিক্ষার্থী কার্যক্রম" },
  { key: "storyOne", label: "শিক্ষার্থী গল্প", description: "গল্প ও কার্যক্রম বিভাগের প্রথম ছবি", defaultUrl: `${officialBase}/2024/12/996087afdd0e4c8e8277a7a066158e3b.jpg`, defaultAlt: "কুড়িগ্রাম সরকারি কলেজে শিক্ষার্থীদের পুরস্কার প্রদান" },
  { key: "storyTwo", label: "কমিউনিটি গল্প", description: "গল্প ও কার্যক্রম বিভাগের দ্বিতীয় ছবি", defaultUrl: `${officialBase}/2026/9/3e856119-ef28-4263-8cd0-63e6efa04d11.jpg`, defaultAlt: "কুড়িগ্রাম সরকারি কলেজের শিক্ষার্থী কার্যক্রম" },
  { key: "quote", label: "কলেজ জীবনের quote", description: "মূল্যবোধ ও কলেজজীবনের বক্তব্য বিভাগের পটভূমি ছবি", defaultUrl: `${officialBase}/2024/12/9c6aa726b38043f181da41e1a9b91d98.jpg`, defaultAlt: "কুড়িগ্রাম সরকারি কলেজে আলোচনা সভা ও দোয়া অনুষ্ঠান" },
  { key: "valueOne", label: "মূল্যবোধের ছবি — সহমর্মিতা", description: "মূল্যবোধ carousel-এর প্রথম ছবি", defaultUrl: `${officialBase}/2026/9/4782d183-c636-4337-a68c-393ba36799ee.jpg`, defaultAlt: "কুড়িগ্রাম সরকারি কলেজের উচ্চ মাধ্যমিক শিক্ষার্থীদের কার্যক্রম" },
  { key: "valueTwo", label: "মূল্যবোধের ছবি — কৌতূহল", description: "মূল্যবোধ carousel-এর দ্বিতীয় ছবি", defaultUrl: `${officialBase}/2026/4/bd087b33-2676-4ed7-a5fe-fdb08c7811c2.jpeg`, defaultAlt: "কুড়িগ্রাম সরকারি কলেজে রবীন্দ্রনাথ ঠাকুরের জন্মজয়ন্তী উদ্‌যাপন" },
  { key: "valueThree", label: "মূল্যবোধের ছবি — সততা", description: "মূল্যবোধ carousel-এর তৃতীয় ছবি", defaultUrl: `${officialBase}/2024/12/f86a772908c741529fb297caf46745ef.png`, defaultAlt: "কুড়িগ্রাম সরকারি কলেজে গণঅভ্যুত্থান দিবসের আয়োজন" },
  { key: "valueFour", label: "মূল্যবোধের ছবি — অন্তর্ভুক্তি", description: "মূল্যবোধ carousel-এর চতুর্থ ছবি", defaultUrl: `${officialBase}/2024/12/9c6aa726b38043f181da41e1a9b91d98.jpg`, defaultAlt: "কুড়িগ্রাম সরকারি কলেজে আলোচনা সভা ও দোয়া অনুষ্ঠান" },
  { key: "valueFive", label: "মূল্যবোধের ছবি — পারস্পরিক শ্রদ্ধা", description: "মূল্যবোধ carousel-এর পঞ্চম ছবি", defaultUrl: `${officialBase}/2024/12/996087afdd0e4c8e8277a7a066158e3b.jpg`, defaultAlt: "কুড়িগ্রাম সরকারি কলেজে মেধাবী শিক্ষার্থীদের পুরস্কার প্রদান" },
  { key: "galleryOne", label: "photo wall ছবি ১", description: "হোমপেজের collage-এর বড় ছবিটি", defaultUrl: `${officialBase}/2026/9/4782d183-c636-4337-a68c-393ba36799ee.jpg`, defaultAlt: "কুড়িগ্রাম সরকারি কলেজের উচ্চ মাধ্যমিক শিক্ষার্থীদের কার্যক্রম" },
  { key: "galleryTwo", label: "photo wall ছবি ২", description: "হোমপেজের collage-এর উপর-সারির ছবি", defaultUrl: `${officialBase}/2026/4/bd087b33-2676-4ed7-a5fe-fdb08c7811c2.jpeg`, defaultAlt: "কুড়িগ্রাম সরকারি কলেজে রবীন্দ্রনাথ ঠাকুরের জন্মজয়ন্তী উদ্‌যাপন" },
  { key: "galleryThree", label: "photo wall ছবি ৩", description: "হোমপেজের collage-এর উপর-সারির ছবি", defaultUrl: `${officialBase}/2024/12/f86a772908c741529fb297caf46745ef.png`, defaultAlt: "কুড়িগ্রাম সরকারি কলেজে গণঅভ্যুত্থান দিবসের আয়োজন" },
  { key: "galleryFour", label: "photo wall ছবি ৪", description: "হোমপেজের collage-এর মাঝ-সারির ছবি", defaultUrl: `${officialBase}/2024/12/9c6aa726b38043f181da41e1a9b91d98.jpg`, defaultAlt: "কুড়িগ্রাম সরকারি কলেজে আলোচনা সভা ও দোয়া অনুষ্ঠান" },
  { key: "galleryFive", label: "photo wall ছবি ৫", description: "হোমপেজের collage-এর মাঝ-সারির ছবি", defaultUrl: `${officialBase}/2024/12/996087afdd0e4c8e8277a7a066158e3b.jpg`, defaultAlt: "কুড়িগ্রাম সরকারি কলেজে মেধাবী শিক্ষার্থীদের পুরস্কার প্রদান" },
  { key: "gallerySix", label: "photo wall ছবি ৬", description: "হোমপেজের collage-এর নিচ-সারির ছবি", defaultUrl: `${officialBase}/2026/9/3e856119-ef28-4263-8cd0-63e6efa04d11.jpg`, defaultAlt: "কুড়িগ্রাম সরকারি কলেজের শিক্ষার্থী কার্যক্রম" },
  { key: "gallerySeven", label: "photo wall ছবি ৭", description: "হোমপেজের collage-এর নিচ-সারির ছবি", defaultUrl: `${officialBase}/2026/9/4782d183-c636-4337-a68c-393ba36799ee.jpg`, defaultAlt: "কুড়িগ্রাম সরকারি কলেজের শিক্ষার্থীদের সমাবেশ" },
  { key: "closing", label: "শেষের CTA ছবি", description: "হোমপেজের শেষের call-to-action বিভাগের ছবি", defaultUrl: `${officialBase}/2026/9/4782d183-c636-4337-a68c-393ba36799ee.jpg`, defaultAlt: "কুড়িগ্রাম সরকারি কলেজ প্রাঙ্গণে শিক্ষার্থীদের সমাবেশ" },
] as const;

export type SiteImageKey = (typeof siteImageSlots)[number]["key"];
export type SiteImage = { key: SiteImageKey; label: string; description: string; url: string; alt: string; isDefault: boolean };

export const defaultSiteImages: SiteImage[] = siteImageSlots.map((slot) => ({
  key: slot.key, label: slot.label, description: slot.description,
  url: slot.defaultUrl, alt: slot.defaultAlt, isDefault: true,
}));
