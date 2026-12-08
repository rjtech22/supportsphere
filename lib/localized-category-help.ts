import type { Locale } from "@/lib/i18n";

type LocalizedHelp = {
  heading: string;
  steps: string[];
  directoryLink: { label: string; path: string };
  faq: [string, string];
};

const indiaTravel: Record<Exclude<Locale, "en">, LocalizedHelp> = {
  ta: {
    heading: "ரயில் பயணச்சீட்டை ரத்து செய்த பின் பணம் வரவில்லையா?",
    steps: [
      "முன்பதிவு செய்த கணக்கில் பயணச்சீட்டு நிலை, ரத்து செய்த தேதி மற்றும் பணத்திருப்பி நிலையைப் பாருங்கள்.",
      "IRCTC மின்னணு பயணச்சீட்டாக இருந்தால் PNR, பரிவர்த்தனை எண் மற்றும் ரத்து செய்த உறுதிப்படுத்தலைத் தயாராக வைத்திருங்கள்.",
      "TDR ஏற்கெனவே தாக்கல் செய்திருந்தால் அதன் எண்ணையும் சேர்த்து, IRCTC அதிகாரப்பூர்வ eQuery வழியில் நிலையை விசாரியுங்கள்."
    ],
    directoryLink: { label: "IRCTC: பணத்திருப்பி மற்றும் TDR உதவி", path: "/in/companies/irctc" },
    faq: ["புகாரில் எந்த எண்ணைக் குறிப்பிட வேண்டும்?", "PNR மற்றும் பரிவர்த்தனை எண்ணைக் குறிப்பிடுங்கள். ஏற்கெனவே புகார் அல்லது TDR இருந்தால் அதன் எண்ணையும் சேர்க்கவும்."]
  },
  hi: {
    heading: "रेल टिकट रद्द करने के बाद रिफंड नहीं मिला?",
    steps: [
      "बुकिंग वाले खाते में टिकट की स्थिति, रद्द करने की तारीख और रिफंड की स्थिति देखें।",
      "IRCTC ई-टिकट के लिए PNR, लेनदेन आईडी और रद्दीकरण की पुष्टि तैयार रखें।",
      "अगर TDR पहले से दाखिल है, तो उसका संदर्भ जोड़कर IRCTC के आधिकारिक eQuery माध्यम से स्थिति पूछें।"
    ],
    directoryLink: { label: "IRCTC रिफंड और TDR सहायता", path: "/in/companies/irctc" },
    faq: ["शिकायत में कौन-सा नंबर देना चाहिए?", "PNR और लेनदेन आईडी दें। अगर पहले से शिकायत या TDR है, तो उसका संदर्भ भी जोड़ें।"]
  },
  fr: {
    heading: "Billet de train annulé, remboursement introuvable ?",
    steps: [
      "Dans le compte utilisé pour réserver, vérifiez le statut du billet, la date d’annulation et le statut du remboursement.",
      "Pour un billet électronique IRCTC, préparez le PNR, la référence de transaction et la confirmation d’annulation.",
      "Si vous avez déjà déposé une demande TDR, ajoutez sa référence et demandez un suivi via le service officiel eQuery d’IRCTC."
    ],
    directoryLink: { label: "IRCTC : aide au remboursement et au suivi TDR", path: "/in/companies/irctc" },
    faq: ["Quelles références joindre à la demande ?", "Indiquez le PNR et la référence de transaction. Ajoutez le numéro du dossier ou du TDR si vous en avez déjà un."]
  }
};

const indiaAppliances: Record<Exclude<Locale, "en">, LocalizedHelp> = {
  ta: {
    heading: "வீட்டு உபகரணத்தின் உத்தரவாதம் அல்லது பழுதுபார்ப்பு உதவி",
    steps: [
      "வாங்கிய ரசீது, மாடல் எண் மற்றும் வரிசை எண்ணைத் தயாராக வைத்திருங்கள். LG உபகரணமாக இருந்தால் அந்த மாடலுக்கான LG India உத்தரவாத விதிகளைப் பாருங்கள்.",
      "புதிய பழுதைப் பதிவு செய்யும்போது அது எப்போது நிகழ்கிறது, பிழைக் குறியீடு உள்ளதா என்பதைக் குறிப்பிடுங்கள்.",
      "பழுதுபார்ப்பு கோரிக்கை ஏற்கெனவே இருந்தால், அதே சேவைக் கோரிக்கை எண்ணைப் பயன்படுத்தி நிலை மற்றும் அடுத்த நடவடிக்கையைக் கேளுங்கள்."
    ],
    directoryLink: { label: "LG India உத்தரவாதம் மற்றும் பழுதுபார்ப்பு இணைப்புகள்", path: "/in/companies/lg-india#lg-quick-support" },
    faq: ["வரிசை எண் மட்டும் உத்தரவாதத்தை உறுதி செய்யுமா?", "இல்லை. அது சாதனத்தை அடையாளம் காண உதவும். வாங்கிய ரசீது, மாடலுக்கான விதிகள் மற்றும் நிறுவனத்தின் மதிப்பீட்டைப் பயன்படுத்தி உறுதி செய்யுங்கள்."]
  },
  hi: {
    heading: "घरेलू उपकरण की वारंटी या मरम्मत की मदद लें",
    steps: [
      "खरीद की रसीद, मॉडल और सीरियल नंबर तैयार रखें। LG उपकरण के लिए उसी मॉडल पर लागू LG India की वारंटी शर्तें देखें।",
      "नई खराबी दर्ज करते समय बताएं कि समस्या कब आती है और कोई त्रुटि कोड दिखता है या नहीं।",
      "अगर मरम्मत का अनुरोध पहले से खुला है, तो उसी सेवा अनुरोध नंबर से स्थिति और अगला कदम पूछें।"
    ],
    directoryLink: { label: "LG India वारंटी और मरम्मत सहायता", path: "/in/companies/lg-india#lg-quick-support" },
    faq: ["क्या सीरियल नंबर से ही वारंटी की पुष्टि हो जाती है?", "नहीं। इससे उपकरण की पहचान होती है। पुष्टि के लिए खरीद की रसीद, मॉडल की शर्तें और कंपनी का आकलन देखें।"]
  },
  fr: {
    heading: "Vérifier la garantie ou suivre la réparation d’un appareil",
    steps: [
      "Préparez la facture, le modèle et le numéro de série. Pour un appareil LG, consultez les conditions de garantie LG India applicables à ce modèle.",
      "Pour une nouvelle panne, indiquez quand le problème apparaît et notez tout code d’erreur affiché.",
      "Si une réparation est déjà ouverte, utilisez la même référence pour demander où en est le dossier et quelle est la prochaine étape."
    ],
    directoryLink: { label: "LG India : garantie, réparation et suivi du dossier", path: "/in/companies/lg-india#lg-quick-support" },
    faq: ["Le numéro de série suffit-il à confirmer la garantie ?", "Il identifie l’appareil. La facture, les conditions du modèle et l’évaluation du fabricant servent à confirmer la prise en charge."]
  }
};

export function getLocalizedCategoryHelp(locale: Locale, country: string, category: string) {
  if (locale === "en" || country !== "in") return undefined;
  if (category === "travel") return indiaTravel[locale];
  if (category === "home-appliances") return indiaAppliances[locale];
  return undefined;
}
