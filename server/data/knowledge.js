/**
 * Curated agricultural knowledge base for the FarmLink AI assistant.
 *
 * Everything here is used by the RAG retriever in server/rag.js and served
 * through /api/schemes, /api/mandi and /api/assistant. Content is written in
 * English, Kannada and Hindi so answers can be returned in the user's language.
 *
 * Sources are listed per item so the UI can show provenance.
 */

export const GOVERNMENT_SCHEMES = [
  {
    id: 'pm-kisan',
    name: { en: 'PM-KISAN (Pradhan Mantri Kisan Samman Nidhi)', kn: 'ಪಿಎಂ-ಕಿಸಾನ್ (ಪ್ರಧಾನ ಮಂತ್ರಿ ಕಿಸಾನ್ ಸಮ್ಮಾನ ನಿಧಿ)', hi: 'पीएम-किसान (प्रधानमंत्री किसान सम्मान निधि)' },
    ministry: 'Ministry of Agriculture & Farmers Welfare, Government of India',
    eligibility: {
      en: 'All landholding farmer families with cultivable land. Institutional landholders and income-tax payers are excluded.',
      kn: 'ಸಾಗುವಳಿ ಭೂಮಿ ಹೊಂದಿರುವ ಎಲ್ಲಾ ರೈತ ಕುಟುಂಬಗಳಿಗೆ. ಸಂಸ್ಥೆಗಳ ಹೆಸರಿನ ಭೂಮಿ ಮತ್ತು ಆದಾಯ ತೆರಿಗೆ ಪಾವತಿದಾರರಿಗೆ ಅನ್ವಯವಿಲ್ಲ.',
      hi: 'खेती योग्य भूमि वाले सभी किसान परिवार। संस्थागत भूमिधारक और आयकर दाता शामिल नहीं हैं।',
    },
    benefits: {
      en: '₹6,000 per year paid in three equal instalments of ₹2,000 directly to the bank account.',
      kn: 'ವರ್ಷಕ್ಕೆ ₹6,000, ತಲಾ ₹2,000 ರಂತೆ ಮೂರು ಕಂತುಗಳಲ್ಲಿ ನೇರವಾಗಿ ಬ್ಯಾಂಕ್ ಖಾತೆಗೆ ಜಮಾ.',
      hi: 'प्रति वर्ष ₹6,000, ₹2,000 की तीन समान किस्तों में सीधे बैंक खाते में।',
    },
    documents: ['Aadhaar card', 'Land records (RTC / Pahani)', 'Bank account details'],
    source: 'pmkisan.gov.in',
    link: 'https://pmkisan.gov.in/',
    tags: ['income support', 'subsidy', 'direct benefit transfer', 'kisan', 'money', '6000'],
  },
  {
    id: 'pmfby',
    name: { en: 'Pradhan Mantri Fasal Bima Yojana (Crop Insurance)', kn: 'ಪ್ರಧಾನ ಮಂತ್ರಿ ಫಸಲ್ ಬೀಮಾ ಯೋಜನೆ (ಬೆಳೆ ವಿಮೆ)', hi: 'प्रधानमंत्री फसल बीमा योजना (फसल बीमा)' },
    ministry: 'Ministry of Agriculture & Farmers Welfare',
    eligibility: {
      en: 'All farmers growing notified crops in notified areas, including tenant farmers and sharecroppers with valid documents.',
      kn: 'ಅಧಿಸೂಚಿತ ಪ್ರದೇಶಗಳಲ್ಲಿ ಅಧಿಸೂಚಿತ ಬೆಳೆ ಬೆಳೆಯುವ ಎಲ್ಲಾ ರೈತರು, ಸರಿಯಾದ ದಾಖಲೆ ಇರುವ ಗೇಣಿದಾರರು ಸೇರಿದಂತೆ.',
      hi: 'अधिसूचित क्षेत्रों में अधिसूचित फसल उगाने वाले सभी किसान, वैध दस्तावेज़ वाले बटाईदार सहित।',
    },
    benefits: {
      en: 'Insurance cover against drought, flood, pest attack and natural calamity. Premium is only 2% for kharif, 1.5% for rabi and 5% for horticulture crops.',
      kn: 'ಬರ, ಪ್ರವಾಹ, ಕೀಟಬಾಧೆ ಮತ್ತು ನೈಸರ್ಗಿಕ ವಿಕೋಪಗಳಿಗೆ ವಿಮೆ ರಕ್ಷಣೆ. ಖಾರಿಫ್‌ಗೆ 2%, ರಬಿಗೆ 1.5%, ತೋಟಗಾರಿಕೆಗೆ 5% ಮಾತ್ರ ಪ್ರೀಮಿಯಂ.',
      hi: 'सूखा, बाढ़, कीट हमला और प्राकृतिक आपदा के लिए बीमा। खरीफ में 2%, रबी में 1.5% और बागवानी में 5% प्रीमियम।',
    },
    documents: ['Aadhaar', 'Bank passbook', 'Sowing certificate / land record'],
    source: 'pmfby.gov.in',
    link: 'https://pmfby.gov.in/',
    tags: ['insurance', 'bima', 'crop loss', 'drought', 'flood', 'risk'],
  },
  {
    id: 'kcc',
    name: { en: 'Kisan Credit Card (KCC)', kn: 'ಕಿಸಾನ್ ಕ್ರೆಡಿಟ್ ಕಾರ್ಡ್ (ಕೆಸಿಸಿ)', hi: 'किसान क्रेडिट कार्ड (केसीसी)' },
    ministry: 'Ministry of Agriculture & Farmers Welfare / NABARD',
    eligibility: {
      en: 'Farmers with land records, tenant farmers, oral lessees and self-help groups of farmers.',
      kn: 'ಭೂ ದಾಖಲೆ ಇರುವ ರೈತರು, ಗೇಣಿದಾರರು ಮತ್ತು ರೈತರ ಸ್ವಸಹಾಯ ಗುಂಪುಗಳು.',
      hi: 'भूमि रिकॉर्ड वाले किसान, बटाईदार और किसान स्वयं सहायता समूह।',
    },
    benefits: {
      en: 'Short-term crop loan up to ₹3 lakh at 4% effective interest with timely repayment. Also covers animal husbandry and fisheries.',
      kn: 'ಸಮಯಕ್ಕೆ ಮರುಪಾವತಿಸಿದರೆ 4% ಪರಿಣಾಮಕಾರಿ ಬಡ್ಡಿದರದಲ್ಲಿ ₹3 ಲಕ್ಷದವರೆಗೆ ಅಲ್ಪಾವಧಿ ಸಾಲ. ಪಶುಸಂಗೋಪನೆ ಮತ್ತು ಮೀನುಗಾರಿಕೆಗೂ ಅನ್ವಯ.',
      hi: 'समय पर भुगतान पर 4% प्रभावी ब्याज दर से ₹3 लाख तक अल्पकालिक फसल ऋण। पशुपालन और मत्स्य पालन भी शामिल।',
    },
    documents: ['Aadhaar', 'Land record (RTC)', 'Passport photo', 'Bank account'],
    source: 'nabard.org',
    link: 'https://www.nabard.org/',
    tags: ['loan', 'credit', 'kcc', 'finance', 'interest', 'money'],
  },
  {
    id: 'raitha-siri',
    name: { en: 'Raitha Siri (Karnataka Millet Incentive)', kn: 'ರೈತ ಸಿರಿ (ಕರ್ನಾಟಕ ಸಿರಿಧಾನ್ಯ ಪ್ರೋತ್ಸಾಹ)', hi: 'रैथा सिरी (कर्नाटक मिलेट प्रोत्साहन)' },
    ministry: 'Government of Karnataka, Department of Agriculture',
    eligibility: {
      en: 'Small and marginal farmers in Karnataka growing minor millets such as ragi, navane, saame and kodo.',
      kn: 'ರಾಗಿ, ನವಣೆ, ಸಾಮೆ, ಹಾರಕ ಮುಂತಾದ ಸಿರಿಧಾನ್ಯ ಬೆಳೆಯುವ ಕರ್ನಾಟಕದ ಸಣ್ಣ ಮತ್ತು ಅತಿ ಸಣ್ಣ ರೈತರು.',
      hi: 'रागी, नवने, सामे, कोदो जैसे छोटे मिलेट उगाने वाले कर्नाटक के लघु और सीमांत किसान।',
    },
    benefits: {
      en: 'Incentive of ₹10,000 per hectare for minor millets, paid through DBT to encourage millet cultivation.',
      kn: 'ಸಿರಿಧಾನ್ಯ ಬೆಳೆಗೆ ಹೆಕ್ಟೇರ್‌ಗೆ ₹10,000 ಪ್ರೋತ್ಸಾಹ ಧನ, ಡಿಬಿಟಿ ಮೂಲಕ ನೇರ ಪಾವತಿ.',
      hi: 'छोटे मिलेट के लिए ₹10,000 प्रति हेक्टेयर प्रोत्साहन, डीबीटी से सीधे भुगतान।',
    },
    documents: ['Aadhaar', 'RTC / Pahani', 'Sowing details'],
    source: 'raitamitra.karnataka.gov.in',
    link: 'https://raitamitra.karnataka.gov.in/',
    tags: ['karnataka', 'millet', 'ragi', 'incentive', 'state scheme', 'siridhanya'],
  },
  {
    id: 'krishi-bhagya',
    name: { en: 'Krishi Bhagya Yojana (Karnataka)', kn: 'ಕೃಷಿ ಭಾಗ್ಯ ಯೋಜನೆ (ಕರ್ನಾಟಕ)', hi: 'कृषि भाग्य योजना (कर्नाटक)' },
    ministry: 'Government of Karnataka, Department of Agriculture',
    eligibility: {
      en: 'Small and marginal farmers in rain-fed areas of Karnataka who need protective irrigation.',
      kn: 'ಕರ್ನಾಟಕದ ಮಳೆಯಾಶ್ರಿತ ಪ್ರದೇಶಗಳ ಸಣ್ಣ ಮತ್ತು ಅತಿ ಸಣ್ಣ ರೈತರು.',
      hi: 'कर्नाटक के वर्षा आधारित क्षेत्रों के लघु और सीमांत किसान।',
    },
    benefits: {
      en: 'Subsidy for farm ponds, poly houses, drip and sprinkler irrigation to protect crops from dry spells.',
      kn: 'ಕೃಷಿ ಹೊಂಡ, ಪಾಲಿಹೌಸ್, ಹನಿ ಮತ್ತು ಸಿಂಪರಣಾ ನೀರಾವರಿಗೆ ಸಬ್ಸಿಡಿ, ಬರ ಪರಿಸ್ಥಿತಿಯಿಂದ ಬೆಳೆ ರಕ್ಷಣೆ.',
      hi: 'खेत तालाब, पॉली हाउस, ड्रिप और स्प्रिंकलर सिंचाई पर सब्सिडी।',
    },
    documents: ['Aadhaar', 'RTC', 'Bank passbook', 'Application at Raitha Samparka Kendra'],
    source: 'raitamitra.karnataka.gov.in',
    link: 'https://raitamitra.karnataka.gov.in/',
    tags: ['karnataka', 'irrigation', 'farm pond', 'drip', 'water', 'subsidy', 'rainfed'],
  },
  {
    id: 'soil-health-card',
    name: { en: 'Soil Health Card Scheme', kn: 'ಮಣ್ಣಿನ ಆರೋಗ್ಯ ಕಾರ್ಡ್ ಯೋಜನೆ', hi: 'मृदा स्वास्थ्य कार्ड योजना' },
    ministry: 'Ministry of Agriculture & Farmers Welfare',
    eligibility: {
      en: 'All farmers across India. Soil samples are collected and tested by the local agriculture department.',
      kn: 'ಭಾರತದ ಎಲ್ಲಾ ರೈತರಿಗೆ. ಸ್ಥಳೀಯ ಕೃಷಿ ಇಲಾಖೆ ಮಣ್ಣಿನ ಮಾದರಿ ಸಂಗ್ರಹಿಸಿ ಪರೀಕ್ಷಿಸುತ್ತದೆ.',
      hi: 'भारत के सभी किसान। स्थानीय कृषि विभाग मिट्टी के नमूने लेकर परीक्षण करता है।',
    },
    benefits: {
      en: 'Free soil test report with nutrient status and a crop-wise fertiliser recommendation, reducing input cost.',
      kn: 'ಉಚಿತ ಮಣ್ಣು ಪರೀಕ್ಷಾ ವರದಿ, ಪೋಷಕಾಂಶ ಮಾಹಿತಿ ಮತ್ತು ಬೆಳೆವಾರು ಗೊಬ್ಬರ ಶಿಫಾರಸು, ಇದರಿಂದ ರಸಗೊಬ್ಬರ ವೆಚ್ಚ ಕಡಿಮೆ.',
      hi: 'मुफ़्त मिट्टी परीक्षण रिपोर्ट, पोषक तत्व स्थिति और फसल-वार उर्वरक सिफ़ारिश से लागत कम।',
    },
    documents: ['Aadhaar', 'Land survey number'],
    source: 'soilhealth.dac.gov.in',
    link: 'https://soilhealth.dac.gov.in/',
    tags: ['soil', 'fertilizer', 'npk', 'test', 'nutrient'],
  },
  {
    id: 'pm-kisan-maandhan',
    name: { en: 'PM Kisan Maandhan Yojana (Pension)', kn: 'ಪಿಎಂ ಕಿಸಾನ್ ಮಾನ್ಧನ್ ಯೋಜನೆ (ಪಿಂಚಣಿ)', hi: 'पीएम किसान मानधन योजना (पेंशन)' },
    ministry: 'Ministry of Agriculture & Farmers Welfare',
    eligibility: {
      en: 'Small and marginal farmers aged 18 to 40 years with up to 2 hectares of land.',
      kn: '18 ರಿಂದ 40 ವರ್ಷ ವಯಸ್ಸಿನ, 2 ಹೆಕ್ಟೇರ್‌ವರೆಗೆ ಭೂಮಿ ಹೊಂದಿರುವ ಸಣ್ಣ ರೈತರು.',
      hi: '18 से 40 वर्ष के, 2 हेक्टेयर तक भूमि वाले लघु एवं सीमांत किसान।',
    },
    benefits: {
      en: 'Guaranteed monthly pension of ₹3,000 after the age of 60. Premium is matched equally by the government.',
      kn: '60 ವರ್ಷದ ನಂತರ ಮಾಸಿಕ ₹3,000 ಖಾತರಿ ಪಿಂಚಣಿ. ಸರ್ಕಾರ ಸಮಾನ ಪ್ರಮಾಣದ ಕೊಡುಗೆ ನೀಡುತ್ತದೆ.',
      hi: '60 वर्ष के बाद ₹3,000 मासिक गारंटीड पेंशन। सरकार बराबर योगदान देती है।',
    },
    documents: ['Aadhaar', 'Bank passbook', 'Land record'],
    source: 'maandhan.in',
    link: 'https://maandhan.in/',
    tags: ['pension', 'old age', 'retirement', 'maandhan'],
  },
];

export const FARMING_GUIDES = [
  {
    id: 'tomato-pest',
    title: { en: 'Tomato pests and disease control', kn: 'ಟೊಮೇಟೊ ಕೀಟ ಮತ್ತು ರೋಗ ನಿಯಂತ್ರಣ', hi: 'टमाटर कीट और रोग नियंत्रण' },
    category: 'pest',
    crops: ['tomato'],
    content: {
      en: 'The two biggest tomato problems are leaf curl virus (spread by whitefly) and early blight (a fungus). Remove and destroy infected plants immediately. Install yellow sticky traps for whitefly at 10 traps per acre. Spray neem oil (5 ml per litre) or imidacloprid 17.8 SL (0.3 ml per litre) for whitefly, and mancozeb 75 WP (2 g per litre) for blight. Avoid overhead watering in the evening and rotate with a non-solanaceous crop.',
      kn: 'ಟೊಮೇಟೊದ ಎರಡು ಪ್ರಮುಖ ಸಮಸ್ಯೆಗಳೆಂದರೆ ಎಲೆ ಮುದುರಿಕೆ ವೈರಸ್ (ಬಿಳಿ ನೊಣದಿಂದ ಹರಡುತ್ತದೆ) ಮತ್ತು ಆರಂಭಿಕ ಅಂಗಮಾರಿ (ಶಿಲೀಂಧ್ರ). ರೋಗಪೀಡಿತ ಗಿಡಗಳನ್ನು ಕಿತ್ತು ನಾಶಮಾಡಿ. ಬಿಳಿ ನೊಣಕ್ಕೆ ಎಕರೆಗೆ 10 ಹಳದಿ ಅಂಟು ಬಲೆ ಅಳವಡಿಸಿ. ನೀಮ್ ಎಣ್ಣೆ (ಲೀಟರ್‌ಗೆ 5 ಮಿ.ಲೀ.) ಅಥವಾ ಇಮಿಡಾಕ್ಲೋಪ್ರಿಡ್ 17.8 SL (ಲೀಟರ್‌ಗೆ 0.3 ಮಿ.ಲೀ.) ಸಿಂಪಡಿಸಿ. ಅಂಗಮಾರಿಗೆ ಮ್ಯಾಂಕೋಜೆಬ್ 75 WP (ಲೀಟರ್‌ಗೆ 2 ಗ್ರಾಂ) ಬಳಸಿ. ಸಂಜೆ ಎಲೆಗಳ ಮೇಲೆ ನೀರು ಹಾಕಬೇಡಿ.',
      hi: 'टमाटर की दो बड़ी समस्याएं हैं लीफ कर्ल वायरस (सफेद मक्खी से फैलता है) और अगेती झुलसा (फंगस)। संक्रमित पौधों को तुरंत निकालकर नष्ट करें। सफेद मक्खी के लिए प्रति एकड़ 10 पीले चिपचिपे ट्रैप लगाएं। नीम तेल (5 मिली प्रति लीटर) या इमिडाक्लोप्रिड 17.8 SL बेहतर मैंकोजेब 75 WP (2 ग्राम प्रति लीटर) झुलसे के लिए। शाम को ऊपर से पानी न डालें।',
    },
    tags: ['tomato', 'pest', 'disease', 'whitefly', 'blight', 'control', 'broadcast'],
    source: 'ICAR / University of Agricultural Sciences, Bengaluru',
  },
  {
    id: 'ragi-pest',
    title: { en: 'Ragi (finger millet) pest and blast control', kn: 'ರಾಗಿ ಕೀಟ ಮತ್ತು ಸುಟ್ಟ ರೋಗ ನಿಯಂತ್ರಣ', hi: 'रागी कीट और झुलसा रोग नियंत्रण' },
    category: 'pest',
    crops: ['ragi'],
    content: {
      en: 'Ragi blast appears as spindle-shaped grey spots on leaves, worst in humid weather. Grow resistant varieties like GPU-28 or ML-365. Treat seed with carbendazim (2 g per kg) before sowing and spray tricyclazole 75 WP (0.6 g per litre) at boot-leaf stage. For stem borer, apply carbofuran granules or release Trichogramma cards. Keep the field free of weeds and avoid excess nitrogen.',
      kn: 'ರಾಗಿಯ ಬ್ಲಾಸ್ಟ್ ರೋಗವು ನೀಳವಾದ ಬೂದು ಚುಕ್ಕೆಗಳಾಗಿ ಕಾಣುತ್ತದೆ, ತೇವಾಂಶ ಹೆಚ್ಚಿದಾಗ ಹೆಚ್ಚು. GPU-28 ಅಥವಾ ML-365 ತಳಿ ಬೆಳೆಯಿರಿ. ಬಿತ್ತನೆಗೆ ಮೊದಲು ಬೀಜಕ್ಕೆ ಕಾರ್ಬೆಂಡಾಜಿಮ್ (ಕೆ.ಜಿ.ಗೆ 2 ಗ್ರಾಂ) ಉಪಚರಿಸಿ, ಕದಿರು ಹಂತದಲ್ಲಿ ಟ್ರೈಸೈಕ್ಲಾಜೋಲ್ 75 WP (ಲೀಟರ್‌ಗೆ 0.6 ಗ್ರಾಂ) ಸಿಂಪಡಿಸಿ. ಕಾಂಡ ಕೊರೆಯುವ ಹುಳುವಿಗೆ ಟ್ರೈಕೋಗ್ರಾಮಾ ಬಳಸಿ.',
      hi: 'रागी का ब्लास्ट रोग पत्तों पर तकली के आकार के भूरे धब्बे बनाता है। GPU-28 या ML-365 जैसी प्रतिरोधी किस्में लगाएं। बुवाई से पहले बीज को कार्बेन्डाजिम (2 ग्राम प्रति किग्रा) से उपचारित करें और बाली अवस्था में ट्राइसाइक्लाजोल 75 WP (0.6 ग्राम प्रति लीटर) छिड़कें। तना छेदक के लिए ट्राइकोग्रामा कार्ड लगाएं।',
    },
    tags: ['ragi', 'millet', 'blast', 'pest', 'borer', 'disease', 'siridhanya'],
    source: 'ICAR / UAS Bengaluru',
  },
  {
    id: 'ipm',
    title: { en: 'Integrated Pest Management (IPM) basics', kn: 'ಸಮನ್ವಿತ ಕೀಟ ನಿರ್ವಹಣೆ (IPM) ಮೂಲಗಳು', hi: 'एकीकृत कीट प्रबंधन (IPM) की मूल बातें' },
    category: 'pest',
    crops: [],
    content: {
      en: 'IPM means using prevention first and chemicals last. Steps: 1) use certified, treated seed and resistant varieties, 2) keep the field clean and rotate crops, 3) monitor with pheromone and yellow sticky traps, 4) encourage natural enemies like ladybirds and spiders, 5) spray only when the pest crosses the economic threshold, choosing the least harmful pesticide.',
      kn: 'IPM ಎಂದರೆ ಮೊದಲು ತಡೆಗಟ್ಟುವಿಕೆ, ಕೊನೆಗೆ ರಾಸಾಯನಿಕ. ಹಂತಗಳು: 1) ಪ್ರಮಾಣೀಕೃತ ಬೀಜ ಮತ್ತು ರೋಗ ನಿರೋಧಕ ತಳಿ, 2) ಕ್ರಾಪ್ ರೊಟೇಶನ್ ಮತ್ತು ಕೃಷಿ ಶುಚಿತ್ವ, 3) ಫೆರೋಮೋನ್ ಮತ್ತು ಹಳದಿ ಅಂಟು ಬಲೆಗಳ ಮೂಲಕ ನಿಗಾ, 4) ಮಿತ್ರ ಕೀಟಗಳ ಸಂರಕ್ಷಣೆ, 5) ಆರ್ಥಿಕ ಮಿತಿ ಮೀರಿದಾಗ ಮಾತ್ರ ಸಿಂಪರಣೆ.',
      hi: 'IPM का मतलब पहले रोकथाम, रसायन सबसे अंत में। चरण: 1) प्रमाणित उपचारित बीज और प्रतिरोधी किस्में, 2) फसल चक्र और खेत की सफाई, 3) फेरोमोन और पीले ट्रैप से निगरानी, 4) मित्र कीटों का संरक्षण, 5) आर्थिक सीमा पार होने पर ही छिड़काव।',
    },
    tags: ['ipm', 'pest', 'organic', 'traps', 'prevention', 'sustainable'],
    source: 'National IPM Programme, ICAR',
  },
  {
    id: 'neem-jeevamrutha',
    title: { en: 'Neem spray and Jeevamrutha (organic inputs)', kn: 'ಬೇವಿನ ಸಿಂಪರಣೆ ಮತ್ತು ಜೀವಾಮೃತ (ಸಾವಯವ ಪದಾರ್ಥ)', hi: 'नीम स्प्रे और जीवामृत (जैविक इनपुट)' },
    category: 'organic',
    crops: [],
    content: {
      en: 'Neem kernel extract: soak 1 kg neem kernel powder in 10 litres of water overnight, filter and spray to control sucking pests and caterpillars. Jeevamrutha: mix 10 kg desi cow dung, 10 litres cow urine, 2 kg jaggery, 2 kg pulse flour and a handful of soil in 200 litres of water, ferment for 5 to 7 days in shade, then apply through irrigation every 15 days. It improves soil microbes and reduces fertiliser need.',
      kn: 'ಬೇವಿನ ಸಿಂಪರಣೆ: 1 ಕೆ.ಜಿ ಬೇವಿನ ಬೀಜ ಪುಡಿಯನ್ನು 10 ಲೀಟರ್ ನೀರಿನಲ್ಲಿ ರಾತ್ರಿ ನೆನೆಸಿ, ಶೋಧಿಸಿ ಸಿಂಪಡಿಸಿ — ರಸಹೀರುವ ಕೀಟ ಮತ್ತು ಲದ್ದಿಗಳಿಗೆ ಪರಿಣಾಮಕಾರಿ. ಜೀವಾಮೃತ: 10 ಕೆ.ಜಿ ಸಾವಿಗೆ ಸಗಣಿ, 10 ಲೀ ಗೋಮೂತ್ರ, 2 ಕೆ.ಜಿ ಬೆಲ್ಲ, 2 ಕೆ.ಜಿ ಹಿಟ್ಟು ಮತ್ತು ಒಂದು ಹಿಡಿ ಮಣ್ಣನ್ನು 200 ಲೀ ನೀರಿನಲ್ಲಿ ಕಲಸಿ, 5-7 ದಿನ ನೆರಳಿನಲ್ಲಿ ಕಿಣ್ವನಗೊಳಿಸಿ, 15 ದಿನಕ್ಕೊಮ್ಮೆ ನೀರಾವರಿಯೊಂದಿಗೆ ಬಳಸಿ.',
      hi: 'नीम स्प्रे: 1 किग्रा नीम बीज पाउडर को 10 लीटर पानी में रातभर भिगोएं, छानकर छिड़कें। जीवामृत: 10 किग्रा देसी गोबर, 10 लीटर गोमूत्र, 2 किग्रा गुड़, 2 किग्रा दाल का आटा और एक मुट्ठी मिट्टी को 200 लीटर पानी में मिलाएं, 5-7 दिन छाया में सड़ाएं, हर 15 दिन में सिंचाई के साथ दें।',
    },
    tags: ['neem', 'organic', 'jeevamrutha', 'natural farming', 'no pesticide', 'soil'],
    source: 'Karnataka State Organic Farming Policy / UAS Bengaluru',
  },
  {
    id: 'drip-water',
    title: { en: 'Drip irrigation and water saving', kn: 'ಹನಿ ನೀರಾವರಿ ಮತ್ತು ನೀರು ಉಳಿತಾಯ', hi: 'ड्रिप सिंचाई और जल संरक्षण' },
    category: 'water',
    crops: [],
    content: {
      en: 'Drip irrigation saves 40 to 60 percent water and increases yield by 20 to 30 percent. Install a filter at the source and flush lateral pipes weekly. Mulching with straw or plastic reduces evaporation further. Irrigate early morning or evening. Under Krishi Bhagya, small farmers get a subsidy of 90 percent on drip and sprinkler systems.',
      kn: 'ಹನಿ ನೀರಾವರಿ 40-60% ನೀರು ಉಳಿಸಿ ಇಳುವರಿ 20-30% ಹೆಚ್ಚಿಸುತ್ತದೆ. ಮೂಲದಲ್ಲಿ ಫಿಲ್ಟರ್ ಅಳವಡಿಸಿ, ವಾರಕ್ಕೊಮ್ಮೆ ಪೈಪ್ ತೊಳೆಯಿರಿ. ಹೊದಿಕೆ (ಮಲ್ಚಿಂಗ್) ಬಳಸಿದರೆ ಆವಿಯಾಗುವಿಕೆ ಕಡಿಮೆ. ಬೆಳಗ್ಗೆ ಅಥವಾ ಸಂಜೆ ನೀರು ಹಾಕಿ. ಕೃಷಿ ಭಾಗ್ಯ ಯೋಜನೆಯಲ್ಲಿ ಸಣ್ಣ ರೈತರಿಗೆ 90% ಸಬ್ಸಿಡಿ.',
      hi: 'ड्रिप सिंचाई 40-60% पानी बचाती है और उपज 20-30% बढ़ाती है। स्रोत पर फिल्टर लगाएं, हर हफ्ते पाइप धोएं। मल्चिंग से वाष्पीकरण और कम होता है। सुबह या शाम सिंचाई करें। कृषि भाग्य में लघु किसानों को ड्रिप पर 90% सब्सिडी।',
    },
    tags: ['water', 'irrigation', 'drip', 'subsidy', 'krishi bhagya', 'drought'],
    source: 'Krishi Bhagya Yojana / Department of Agriculture, Karnataka',
  },
  {
    id: 'post-harvest',
    title: { en: 'Harvesting, grading and storage', kn: 'ಕೊಯ್ಲು, ದರ್ಜೆಗೊಳಿಸುವಿಕೆ ಮತ್ತು ಸಂಗ್ರಹಣೆ', hi: 'कटाई, ग्रेडिंग और भंडारण' },
    category: 'post-harvest',
    crops: [],
    content: {
      en: 'Harvest at the right maturity, preferably in the cool morning. Grade produce by size and quality before packing, because graded produce fetches 10 to 20 percent more. Use clean crates, not gunny bags, for vegetables. Store grains at below 12 percent moisture. For tomato and mango, pack in ventilated crates to reduce damage in transit.',
      kn: 'ಸರಿಯಾದ ಹಂತದಲ್ಲಿ, ಬೆಳಗ್ಗೆ ತಂಪಾದ ಸಮಯದಲ್ಲಿ ಕೊಯ್ಲು ಮಾಡಿ. ಪ್ಯಾಕಿಂಗ್‌ಗೆ ಮುಂಚೆ ಗಾತ್ರ ಮತ್ತು ಗುಣಮಟ್ಟದ ಪ್ರಕಾರ ದರ್ಜೆಗೊಳಿಸಿ — ದರ್ಜೆ ಮಾಡಿದ ಉತ್ಪನ್ನಕ್ಕೆ 10-20% ಹೆಚ್ಚು ಬೆಲೆ ಸಿಗುತ್ತದೆ. ತರಕಾರಿಗೆ ಗೋಣಿಚೀಲ ಬದಲು ಸ್ವಚ್ಛ ಕ್ರೇಟ್ ಬಳಸಿ. ಧಾನ್ಯದಲ್ಲಿ ತೇವಾಂಶ 12% ಕ್ಕಿಂತ ಕಡಿಮೆ ಇರಲಿ.',
      hi: 'सही परिपक्वता पर, ठंडी सुबह कटाई करें। पैकिंग से पहले आकार और गुणवत्ता से ग्रेडिंग करें, ग्रेडेड उत्पाद 10-20% अधिक दाम दिलाता है। सब्जियों के लिए बोरी की जगह साफ क्रेट उपयोग करें। अनाज में नमी 12% से कम रखें।',
    },
    tags: ['harvest', 'grading', 'storage', 'packing', 'post harvest', 'price'],
    source: 'ICAR Post Harvest Technology / NABARD',
  },
  {
    id: 'soil-fertility',
    title: { en: 'Soil health and fertiliser planning', kn: 'ಮಣ್ಣಿನ ಆರೋಗ್ಯ ಮತ್ತು ಗೊಬ್ಬರ ಯೋಜನೆ', hi: 'मृदा स्वास्थ्य और उर्वरक योजना' },
    category: 'soil',
    crops: [],
    content: {
      en: 'Always test your soil every two to three years and follow the Soil Health Card recommendation instead of applying fertiliser blindly. Apply half the nitrogen as a basal dose and the rest in two splits. Add 5 to 10 tonnes of farmyard manure per hectare yearly and include a legume in rotation to fix nitrogen naturally.',
      kn: 'ಪ್ರತಿ 2-3 ವರ್ಷಕ್ಕೊಮ್ಮೆ ಮಣ್ಣು ಪರೀಕ್ಷಿಸಿ, ಮಣ್ಣಿನ ಆರೋಗ್ಯ ಕಾರ್ಡ್ ಶಿಫಾರಸು ಪಾಲಿಸಿ. ಸಾರಜನಕದ ಅರ್ಧ ಭಾಗವನ್ನು ಬುಡದಲ್ಲಿ, ಉಳಿದದ್ದನ್ನು ಎರಡು ಕಂತುಗಳಲ್ಲಿ ಹಾಕಿ. ವರ್ಷಕ್ಕೆ ಹೆಕ್ಟೇರ್‌ಗೆ 5-10 ಟನ್ ಸಾವಯವ ಗೊಬ್ಬರ ಸೇರಿಸಿ, ಬೆಳೆ ಸರದಿಯಲ್ಲಿ ಬೇಳೆ ಬೆಳೆ ಸೇರಿಸಿ.',
      hi: 'हर 2-3 साल में मिट्टी परीक्षण करें और मृदा स्वास्थ्य कार्ड की सिफ़ारिश मानें। नाइट्रोजन का आधा भाग बेसल में, बाकी दो बार में दें। प्रति हेक्टेयर सालाना 5-10 टन गोबर खाद डालें और फसल चक्र में दलहन शामिल करें।',
    },
    tags: ['soil', 'fertilizer', 'npk', 'manure', 'health card', 'nutrient'],
    source: 'Soil Health Card Scheme / UAS Bengaluru',
  },
  {
    id: 'mango-care',
    title: { en: 'Mango flowering and fruit care', kn: 'ಮಾವಿನ ಹೂ ಬರುವಿಕೆ ಮತ್ತು ಹಣ್ಣಿನ ಆರೈಕೆ', hi: 'आम में फूल और फल की देखभाल' },
    category: 'horticulture',
    crops: ['mango'],
    content: {
      en: 'Mango needs a dry spell before flowering; avoid irrigation for 6 to 8 weeks before the flowering season. Spray 1 percent potassium nitrate or 2 percent urea at flower initiation to improve flowering. Control hoppers with imidacloprid (0.3 ml per litre) and anthracnose with carbendazim (1 g per litre). Harvest at 110 to 120 days after flowering and dip fruit in hot water to extend shelf life.',
      kn: 'ಮಾವಿಗೆ ಹೂ ಬರುವ ಮುಂಚೆ ಒಣ ಅವಧಿ ಬೇಕು; ಹೂ ಬರುವಿಕೆಗೆ 6-8 ವಾರ ಮುಂಚೆ ನೀರು ಹಾಕಬೇಡಿ. ಹೂ ಬರುವಾಗ 1% ಪೊಟ್ಯಾಸಿಯಮ್ ನೈಟ್ರೇಟ್ ಅಥವಾ 2% ಯೂರಿಯಾ ಸಿಂಪಡಿಸಿ. ಹಾಪರ್‌ಗೆ ಇಮಿಡಾಕ್ಲೋಪ್ರಿಡ್ (ಲೀಟರ್‌ಗೆ 0.3 ಮಿ.ಲೀ.) ಮತ್ತು ಆಂಥ್ರಾಕ್ನೋಸ್‌ಗೆ ಕಾರ್ಬೆಂಡಾಜಿಮ್ (ಲೀಟರ್‌ಗೆ 1 ಗ್ರಾಂ) ಬಳಸಿ. ಹೂ ಬಂದ 110-120 ದಿನಕ್ಕೆ ಕೊಯ್ಲು ಮಾಡಿ.',
      hi: 'आम में फूल आने से पहले सूखा दौर चाहिए; फूल से 6-8 हफ्ते पहले सिंचाई बंद करें। फूल आने पर 1% पोटैशियम नाइट्रेट या 2% यूरिया छिड़कें। हॉपर के लिए इमिडाक्लोप्रिड (0.3 मिली प्रति लीटर) और एंथ्रेक्नोज के लिए कार्बेन्डाजिम (1 ग्राम प्रति लीटर)। फूल के 110-120 दिन बाद कटाई करें।',
    },
    tags: ['mango', 'flowering', 'fruit', 'horticulture', 'anthracnose', 'hopper'],
    source: 'ICAR / IIHR Bengaluru',
  },
  {
    id: 'weather-spray',
    title: { en: 'When to spray based on weather', kn: 'ಹವಾಮಾನ ಆಧರಿಸಿ ಯಾವಾಗ ಸಿಂಪಡಿಸಬೇಕು', hi: 'मौसम के अनुसार छिड़काव कब करें' },
    category: 'weather',
    crops: [],
    content: {
      en: 'Do not spray if rain is expected within 6 hours, if wind speed is above 15 km/h, or at midday when the temperature is above 32 degrees. Spray in the early morning or late evening. High humidity favours fungal disease, so keep a protective spray ready. Very hot and dry weather suits sucking pests like mites and thrips.',
      kn: '6 ಗಂಟೆಯೊಳಗೆ ಮಳೆ ನಿರೀಕ್ಷಿತವಿದ್ದರೆ, ಗಾಳಿ ವೇಗ 15 ಕಿ.ಮೀ/ಗಂಟೆಗಿಂತ ಹೆಚ್ಚಿದ್ದರೆ ಅಥವಾ ಮಧ್ಯಾಹ್ನ 32°C ಮೇಲಿದ್ದರೆ ಸಿಂಪಡಿಸಬೇಡಿ. ಬೆಳಗ್ಗೆ ಅಥವಾ ಸಂಜೆ ಸಿಂಪಡಿಸಿ. ತೇವಾಂಶ ಹೆಚ್ಚಿದ್ದರೆ ಶಿಲೀಂಧ್ರ ರೋಗ ಹೆಚ್ಚು. ಬಿಸಿ ಒಣ ಹವಾಮಾನದಲ್ಲಿ ನುಸಿ, ಹೇನು ಹೆಚ್ಚು.',
      hi: 'अगर 6 घंटे में बारिश की संभावना हो, हवा 15 किमी/घंटा से तेज़ हो या दोपहर में तापमान 32 डिग्री से ऊपर हो तो छिड़काव न करें। सुबह या शाम छिड़कें। ज़्यादा नमी से फंगस बढ़ता है। गर्म सूखे मौसम में माइट और थ्रिप्स बढ़ते हैं।',
    },
    tags: ['weather', 'spray', 'fungus', 'timing', 'rain', 'wind', 'humidity'],
    source: 'IMD Agromet Advisory Services',
  },
  {
    id: 'farmlink-escrow',
    title: { en: 'FarmLink 20/80 Escrow & Smart Harvest Calendar', kn: 'ಫಾರ್ಮ್‌ಲಿಂಕ್ 20/80 ಎಸ್ಕ್ರೋ ಮತ್ತು ಸ್ಮಾರ್ಟ್ ಕೊಯ್ಲು ಕ್ಯಾಲೆಂಡರ್', hi: 'फार्मलिंक 20/80 एस्क्रो और स्मार्ट कटाई कैलेंडर' },
    category: 'platform',
    crops: [],
    content: {
      en: 'On FarmLink AI, buyers can pre-book upcoming harvests 1 to 4 weeks ahead on the Harvest Calendar by locking 20% advance escrow. Farmers upload a 7-day mid-growth photo check-in before harvest. At delivery, the customer verifies the 4-digit OTP and the remaining 80% escrow releases to the farmer (97.5% net after a 2.5% platform fee).',
      kn: 'ಫಾರ್ಮ್‌ಲಿಂಕ್ AI ನಲ್ಲಿ ಖರೀದಿದಾರರು ಕೊಯ್ಲು ಕ್ಯಾಲೆಂಡರ್ ಮೂಲಕ 1–4 ವಾರಗಳ ಮುಂಚಿತವಾಗಿ 20% ಮುಂಗಡ ಎಸ್ಕ್ರೋ ಇರಿಸಿ ಬೆಳೆ ಬುಕ್ ಮಾಡಬಹುದು. ರೈತರು 7 ದಿನಗಳ ಮುಂಚೆ ಬೆಳೆ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡುತ್ತಾರೆ. ವಿತರಣೆಯ ವೇಳೆ ಗ್ರಾಹಕರು 4-ಅಂಕಿಯ OTP ನೀಡಿದಾಗ ಉಳಿದ 80% ಮೊತ್ತ ರೈತರಿಗೆ (2.5% ಶುಲ್ಕದ ನಂತರ 97.5%) ಬಿಡುಗಡೆಯಾಗುತ್ತದೆ.',
      hi: 'फार्मलिंक AI पर खरीदार हार्वेस्ट कैलेंडर से 1–4 हफ्ते पहले 20% एडवांस एस्क्रो देकर फसल प्री-बुक कर सकते हैं। किसान कटाई से 7 दिन पहले ग्रोथ फोटो अपलोड करते हैं। डिलीवरी पर ग्राहक 4-अंकीय OTP सत्यापित करता है और शेष 80% किसान को (2.5% शुल्क के बाद 97.5%) मिल जाता है।',
    },
    tags: ['escrow', '20/80', 'pre-book', 'harvest calendar', 'advance', 'otp', 'payment', 'fee'],
    source: 'FarmLink AI Platform Guide',
  },
  {
    id: 'farmlink-verification',
    title: { en: 'Field Officer Verification, QR Seal & Delivery Flow', kn: 'ಕ್ಷೇತ್ರ ಅಧಿಕಾರಿ ಪರಿಶೀಲನೆ, QR ಸೀಲ್ ಮತ್ತು ವಿತರಣೆ', hi: 'फील्ड ऑफिसर सत्यापन, QR सील और डिलीवरी प्रक्रिया' },
    category: 'platform',
    crops: [],
    content: {
      en: 'FarmLink Field Verification Officers inspect produce on the farm with GPS-stamped live camera proof and apply a tamper-evident QR seal before dispatch. At the customer doorstep, the officer confirms GPS arrival, checks weight/damage with AI side-by-side comparison, collects buyer feedback, and releases payment safely.',
      kn: 'ಫಾರ್ಮ್‌ಲಿಂಕ್ ಕ್ಷೇತ್ರ ಅಧಿಕಾರಿಗಳು ಜಮೀನಿನಲ್ಲಿ GPS ಲೈವ್ ಕ್ಯಾಮೆರಾ ಸಾಕ್ಷ್ಯದೊಂದಿಗೆ ಬೆಳೆಯನ್ನು ಪರಿಶೀಲಿಸಿ QR ಸೀಲ್ ಹಾಕುತ್ತಾರೆ. ಗ್ರಾಹಕರ ಮನೆ ಬಾಗಿಲಲ್ಲಿ GPS ಚೆಕ್-ಇನ್, AI ಹೋಲಿಕೆ ಮತ್ತು ತೂಕ/ಗುಣಮಟ್ಟ ಪರೀಕ್ಷೆ ನಡೆಸಿ ಪಾವತಿ ಸುರಕ್ಷಿತವಾಗಿ ಪೂರ್ಣಗೊಳಿಸುತ್ತಾರೆ.',
      hi: 'फार्मलिंक फील्ड ऑफिसर खेत पर GPS लाइव कैमरा प्रूफ के साथ उपज की जांच करते हैं और डिस्पैच से पहले QR सील लगाते हैं। ग्राहक के दरवाजे पर वे GPS चेक-इन, AI तुलना और गुणवत्ता जांच कर भुगतान सुरक्षित रूप से पूरा करते हैं।',
    },
    tags: ['employee', 'officer', 'verification', 'qr', 'seal', 'delivery', 'dispute', 'refund'],
    source: 'FarmLink AI Verification Protocol',
  },
];

/**
 * Reference mandi (wholesale market) prices.
 * Real mandi feeds need a data.gov.in API key; without one these clearly
 * labelled sample values are served so the comparison feature still works.
 */
export const MANDI_PRICES = [
  { key: 'tomato', en: 'Tomato', kn: 'ಟೊಮೇಟೊ', hi: 'टमाटर', unit: 'kg', min: 22, max: 38, modal: 32, market: 'Yeshwanthpur APMC, Bengaluru' },
  { key: 'potato', en: 'Potato', kn: 'ಆಲೂಗಡ್ಡೆ', hi: 'आलू', unit: 'kg', min: 18, max: 30, modal: 26, market: 'Yeshwanthpur APMC, Bengaluru' },
  { key: 'onion', en: 'Onion', kn: 'ಈರುಳ್ಳಿ', hi: 'प्याज', unit: 'kg', min: 20, max: 34, modal: 28, market: 'Binny Mill APMC, Bengaluru' },
  { key: 'carrot', en: 'Carrot', kn: 'ಕ್ಯಾರೆಟ್', hi: 'गाजर', unit: 'kg', min: 26, max: 42, modal: 35, market: 'Yeshwanthpur APMC, Bengaluru' },
  { key: 'beans', en: 'Beans', kn: 'ಹುರುಳಿಕಾಯಿ', hi: 'सेम', unit: 'kg', min: 34, max: 55, modal: 45, market: 'Yeshwanthpur APMC, Bengaluru' },
  { key: 'chilli', en: 'Green Chilli', kn: 'ಹಸಿಮೆಣಸು', hi: 'हरी मिर्च', unit: 'kg', min: 30, max: 52, modal: 42, market: 'Binny Mill APMC, Bengaluru' },
  { key: 'brinjal', en: 'Brinjal', kn: 'ಬದನೆಕಾಯಿ', hi: 'बैंगन', unit: 'kg', min: 16, max: 30, modal: 24, market: 'Yeshwanthpur APMC, Bengaluru' },
  { key: 'banana', en: 'Banana', kn: 'ಬಾಳೆಹಣ್ಣು', hi: 'केला', unit: 'dozen', min: 40, max: 68, modal: 55, market: 'Binny Mill APMC, Bengaluru' },
  { key: 'mango', en: 'Mango', kn: 'ಮಾವು', hi: 'आम', unit: 'kg', min: 70, max: 115, modal: 90, market: 'Yeshwanthpur APMC, Bengaluru' },
  { key: 'papaya', en: 'Papaya', kn: 'ಪಪ್ಪಾಯಿ', hi: 'पपीता', unit: 'kg', min: 20, max: 38, modal: 30, market: 'Binny Mill APMC, Bengaluru' },
  { key: 'grapes', en: 'Grapes', kn: 'ದ್ರಾಕ್ಷಿ', hi: 'अंगूर', unit: 'kg', min: 55, max: 92, modal: 75, market: 'Yeshwanthpur APMC, Bengaluru' },
  { key: 'coconut', en: 'Coconut', kn: 'ತೆಂಗಿನಕಾಯಿ', hi: 'नारियल', unit: 'piece', min: 24, max: 40, modal: 32, market: 'Binny Mill APMC, Bengaluru' },
  { key: 'ragi', en: 'Ragi (Finger Millet)', kn: 'ರಾಗಿ', hi: 'रागी', unit: 'kg', min: 30, max: 45, modal: 38, market: 'Kolar APMC' },
  { key: 'paddy', en: 'Paddy (Rice)', kn: 'ಭತ್ತ', hi: 'धान', unit: 'kg', min: 18, max: 27, modal: 23, market: 'Mandya APMC' },
  { key: 'maize', en: 'Sweet Corn', kn: 'ಸಿಹಿ ಮೆಕ್ಕೆಜೋಳ', hi: 'मीठी मक्का', unit: 'kg', min: 14, max: 25, modal: 20, market: 'Kolar APMC' },
  { key: 'groundnut', en: 'Groundnut', kn: 'ಶೇಂಗಾ', hi: 'मूंगफली', unit: 'kg', min: 50, max: 74, modal: 62, market: 'Chitradurga APMC' },
  { key: 'turmeric', en: 'Turmeric', kn: 'ಅರಿಶಿನ', hi: 'हल्दी', unit: 'kg', min: 95, max: 145, modal: 120, market: 'Chamarajanagar APMC' },
  { key: 'ginger', en: 'Ginger', kn: 'ಶುಂಠಿ', hi: 'अदरक', unit: 'kg', min: 55, max: 88, modal: 70, market: 'Yeshwanthpur APMC, Bengaluru' },
  { key: 'coriander', en: 'Coriander', kn: 'ಕೊತ್ತಂಬರಿ', hi: 'धनिया', unit: 'kg', min: 36, max: 60, modal: 48, market: 'Binny Mill APMC, Bengaluru' },
  { key: 'marigold', en: 'Marigold', kn: 'ಚೆಂಡುಹೂವು', hi: 'गेंदा', unit: 'kg', min: 40, max: 80, modal: 60, market: 'Binny Mill APMC, Bengaluru' },
];

export const MANDI_META = {
  source: 'AGMARKNET (sample values — live feed not connected)',
  note: {
    en: 'These are reference wholesale prices for planning. Confirm with your local APMC before selling.',
    kn: 'ಇವು ಯೋಜನೆಗಾಗಿ ಉಲ್ಲೇಖ ಸಗಟು ಬೆಲೆಗಳು. ಮಾರಾಟಕ್ಕೆ ಮೊದಲು ನಿಮ್ಮ ಸ್ಥಳೀಯ ಎಪಿಎಂಸಿ ಬೆಲೆ ಖಚಿತಪಡಿಸಿ.',
    hi: 'ये योजना के लिए संदर्भ थोक भाव हैं। बेचने से पहले अपने स्थानीय APMC से पुष्टि करें।',
  },
};
