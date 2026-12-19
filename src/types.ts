export type SupportedLang =
  | 'en'
  | 'hi'
  | 'mr'
  | 'gu'
  | 'ta'
  | 'te'
  | 'kn'
  | 'bn'
  | 'ml'
  | 'pa';

export const LANGUAGES: {
  code: SupportedLang;
  nativeName: string;
  englishName: string;
  speechLocale: string;
}[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', speechLocale: 'en-IN' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', speechLocale: 'hi-IN' },
  { code: 'mr', nativeName: 'मराठी', englishName: 'Marathi', speechLocale: 'mr-IN' },
  { code: 'gu', nativeName: 'ગુજરાતી', englishName: 'Gujarati', speechLocale: 'gu-IN' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', speechLocale: 'ta-IN' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu', speechLocale: 'te-IN' },
  { code: 'kn', nativeName: 'ಕನ್ನಡ', englishName: 'Kannada', speechLocale: 'kn-IN' },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', speechLocale: 'bn-IN' },
  { code: 'ml', nativeName: 'മലയാളം', englishName: 'Malayalam', speechLocale: 'ml-IN' },
  { code: 'pa', nativeName: 'ਪੰਜਾਬੀ', englishName: 'Punjabi', speechLocale: 'pa-IN' },
];

export type Role =
  | 'patient'
  | 'doctor'
  | 'family_caregiver'
  | 'hospital_admin'
  | 'nurse'
  | 'pharmacist'
  | 'blood_bank_admin'
  | 'ambulance_operator'
  | 'diagnostic_admin'
  | 'camp_organizer'
  | 'platform_admin';

export const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: 'patient', label: 'Patient' },
  { value: 'doctor', label: 'Doctor' },
  { value: 'family_caregiver', label: 'Family Caregiver' },
  { value: 'hospital_admin', label: 'Hospital Admin' },
  { value: 'nurse', label: 'Nurse' },
  { value: 'pharmacist', label: 'Pharmacist' },
  { value: 'blood_bank_admin', label: 'Blood Bank Admin' },
  { value: 'ambulance_operator', label: 'Ambulance Operator' },
  { value: 'diagnostic_admin', label: 'Diagnostic Centre Admin' },
  { value: 'camp_organizer', label: 'Health Camp Organizer' },
  { value: 'platform_admin', label: 'Platform Admin' },
];

export type AppTab = 'discover' | 'saathi' | 'care' | 'emergency' | 'portals';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  roles: Role[];
  preferredLanguage: SupportedLang | null;
}

export interface VerifiedHospital {
  id: string;
  name: string;
  category: string;
  registrationNumber: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  contactPhone: string;
  emergencyPhone?: string;
  weekendAvailable: boolean;
  facilities: {
    emergency: boolean;
    bloodBank: boolean;
    ambulance: boolean;
    maternityNicu: boolean;
  };
  acceptedGovtSchemes: string[];
  verificationStatus: 'pending' | 'verified' | 'rejected';
  distanceKm?: number | null;
}

export interface GooglePlaceResult {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  phone?: string;
  rating?: number;
  userRatingCount?: number;
  openNow?: boolean | null;
  googleMapsUri?: string;
  distanceKm: number | null;
  primaryType?: string;
}

export interface SearchIntent {
  kind: 'hospital' | 'doctor' | 'pharmacy' | 'dentist' | 'physiotherapist';
  specialty: string;
}

export const COPY: Record<
  'en' | 'hi' | 'mr',
  {
    navDiscover: string;
    navSaathi: string;
    navCare: string;
    navEmergency: string;
    navPortals: string;
    heroTitle: string;
    heroSubtitle: string;
    saathiPlaceholder: string;
    emergencyButton: string;
  }
> = {
  en: {
    navDiscover: 'Discover',
    navSaathi: 'AI Saathi',
    navCare: 'Care & Schemes',
    navEmergency: 'Emergency',
    navPortals: 'Portals',
    heroTitle: 'Find verified hospitals and nearby doctors in real time',
    heroSubtitle:
      'Search live Google Maps listings around your location alongside JeevanCare-verified facilities, multilingual navigation, and honest availability reporting.',
    saathiPlaceholder: 'Ask AI Saathi (e.g., find an orthopaedic doctor near me)',
    emergencyButton: 'Emergency 112',
  },
  hi: {
    navDiscover: 'खोजें',
    navSaathi: 'AI साथी',
    navCare: 'स्वास्थ्य व योजनाएँ',
    navEmergency: 'आपातकालीन',
    navPortals: 'पोर्टल',
    heroTitle: 'अपने पास सत्यापित अस्पताल और डॉक्टर तुरंत खोजें',
    heroSubtitle:
      'अपने स्थान के आस-पास लाइव Google मैप्स परिणाम, सत्यापित अस्पताल, बहुभाषी मार्गदर्शन और पारदर्शी जानकारी देखें।',
    saathiPlaceholder: 'AI साथी से पूछें (जैसे: मेरे पास हड्डी का डॉक्टर खोजें)',
    emergencyButton: 'आपातकाल 112',
  },
  mr: {
    navDiscover: 'शोध',
    navSaathi: 'AI साथी',
    navCare: 'सेवा व योजना',
    navEmergency: 'आपत्कालीन',
    navPortals: 'पोर्टल',
    heroTitle: 'तुमच्या जवळची प्रमाणित रुग्णालये व डॉक्टर शोधा',
    heroSubtitle:
      'तुमच्या लोकेशनजवळील थेट Google मॅप्स नोंदी, प्रमाणित रुग्णालये, बहुभाषिक मार्गदर्शन आणि अचूक उपलब्धता पहा.',
    saathiPlaceholder: 'AI साथीला विचारा (उदा. मला जवळचा हाडांचा डॉक्टर शोधायचा आहे)',
    emergencyButton: 'आपत्कालीन 112',
  },
};

export function getUiCopy(lang: SupportedLang) {
  if (lang === 'hi') return COPY.hi;
  if (lang === 'mr') return COPY.mr;
  return COPY.en;
}

export function getSpeechLocale(lang: SupportedLang | null): string {
  return LANGUAGES.find((l) => l.code === lang)?.speechLocale ?? 'en-IN';
}
