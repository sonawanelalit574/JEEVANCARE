import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Runtime-only HMAC signing secret (set SESSION_SECRET in production Secrets)
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

// --- Types ---
type Role =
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

type SupportedLang =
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

interface UserRecord {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  passwordHash: string;
  roles: Role[];
  preferredLanguage: SupportedLang | null;
  createdAt: string;
}

interface ConsentRecord {
  id: string;
  userId: string;
  purpose: string;
  granted: boolean;
  noticeVersion: string;
  grantedAt: string;
  revokedAt?: string | null;
}

interface AuditLogRecord {
  id: string;
  actorUserId: string | null;
  actorRole: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  createdAt: string;
}

interface HospitalRecord {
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
  verificationDocNote: string;
  submittedByUserId: string;
  verifiedAt?: string;
  createdAt: string;
}

interface DoctorRecord {
  id: string;
  userId: string;
  fullName: string;
  primaryHospitalId?: string | null;
  medicalRegNumber: string;
  specialty: string;
  experienceYears: number;
  consultationFeeInr?: number | null;
  weekendAvailable: boolean;
  languagesSpoken: string[];
  verificationStatus: 'pending' | 'verified' | 'rejected';
  verifiedAt?: string;
  createdAt: string;
}

interface BedUpdateRecord {
  id: string;
  hospitalId: string;
  bedType: string;
  totalBeds: number;
  availableBeds: number;
  updatedByUserId: string;
  reportedAt: string;
}

interface AppointmentRecord {
  id: string;
  patientUserId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  hospitalId: string;
  hospitalName: string;
  scheduledAt: string;
  queueToken: number;
  status: string;
  createdAt: string;
}

interface AdmissionRecord {
  id: string;
  patientUserId: string;
  patientName: string;
  hospitalId: string;
  ward: string;
  bedLabel: string;
  status: string;
  dischargeSummary?: string;
  updatedAt: string;
}

interface HealthCampRecord {
  id: string;
  title: string;
  campType: string;
  organizerName: string;
  location: string;
  startsAt: string;
  totalSlots: number;
  availableSlots: number;
  freeMedicines: boolean;
  createdByUserId: string;
  createdAt: string;
}

interface CampRegistrationRecord {
  id: string;
  campId: string;
  userId: string;
  userName: string;
  registeredAt: string;
}

interface BloodBankRecord {
  id: string;
  name: string;
  city: string;
  contactPhone: string;
  verificationStatus: 'verified' | 'pending';
  createdByUserId: string;
  createdAt: string;
}

interface BloodInventoryRecord {
  id: string;
  bloodBankId: string;
  bloodGroup: string;
  unitsAvailable: number;
  updatedByUserId: string;
  updatedAt: string;
}

interface AmbulanceRequestRecord {
  id: string;
  patientUserId: string;
  patientName: string;
  pickupAddress: string;
  contactPhone: string;
  notes?: string;
  latitude?: number | null;
  longitude?: number | null;
  status: 'REQUESTED' | 'DISPATCHED' | 'COMPLETED';
  createdAt: string;
}

interface PrescriptionRecord {
  id: string;
  patientUserId: string;
  patientEmail?: string;
  approvedByDoctorId: string;
  approvedByDoctorName: string;
  medicines: Array<{ name: string; dosage: string; schedule: string }>;
  clinicalNotes?: string;
  doctorApprovedAt: string;
}

interface PregnancyRecord {
  id: string;
  userId: string;
  gestationWeeks: number;
  highRisk: boolean;
  nextAncDate: string;
  createdAt: string;
}

interface VaccinationRecord {
  id: string;
  userId: string;
  babyName: string;
  vaccineName: string;
  dueDate: string;
  completed: boolean;
  createdAt: string;
}

interface HealthMeasurementRecord {
  id: string;
  userId: string;
  bpSystolic?: number | null;
  bpDiastolic?: number | null;
  glucoseMgdl?: number | null;
  weightKg?: number | null;
  recordedAt: string;
}

interface StoreData {
  users: UserRecord[];
  consents: ConsentRecord[];
  auditLogs: AuditLogRecord[];
  hospitals: HospitalRecord[];
  doctors: DoctorRecord[];
  bedUpdates: BedUpdateRecord[];
  appointments: AppointmentRecord[];
  admissions: AdmissionRecord[];
  camps: HealthCampRecord[];
  campRegistrations: CampRegistrationRecord[];
  bloodBanks: BloodBankRecord[];
  bloodInventory: BloodInventoryRecord[];
  ambulanceRequests: AmbulanceRequestRecord[];
  prescriptions: PrescriptionRecord[];
  pregnancies: PregnancyRecord[];
  vaccinations: VaccinationRecord[];
  measurements: HealthMeasurementRecord[];
}

// --- Zero Fake Data Store (starts empty; stores only user/operator-submitted records) ---
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'jeevancare_store.json');

function emptyStore(): StoreData {
  return {
    users: [],
    consents: [],
    auditLogs: [],
    hospitals: [],
    doctors: [],
    bedUpdates: [],
    appointments: [],
    admissions: [],
    camps: [],
    campRegistrations: [],
    bloodBanks: [],
    bloodInventory: [],
    ambulanceRequests: [],
    prescriptions: [],
    pregnancies: [],
    vaccinations: [],
    measurements: [],
  };
}

function loadStore(): StoreData {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
      return { ...emptyStore(), ...parsed };
    }
  } catch (err) {
    console.error('Failed to read store file, starting fresh:', err);
  }
  return emptyStore();
}

const store: StoreData = loadStore();

function saveStore(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to persist store file:', err);
  }
}

// --- Helpers ---
function newId(): string {
  return crypto.randomUUID();
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

interface AuthClaims {
  sub: string;
  email: string;
  fullName: string;
  roles: Role[];
  exp: number;
}

function signToken(user: UserRecord): string {
  const payload: AuthClaims = {
    sub: user.id,
    email: user.email,
    fullName: user.fullName,
    roles: user.roles,
    exp: Date.now() + 1000 * 60 * 60 * 24, // 24 hours
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): AuthClaims | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(body)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const claims = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf-8')
    ) as AuthClaims;
    if (claims.exp < Date.now()) return null;
    return claims;
  } catch {
    return null;
  }
}

function writeAudit(
  actorUserId: string | null,
  actorRole: string | null,
  action: string,
  resourceType: string,
  resourceId: string | null
): void {
  store.auditLogs.unshift({
    id: newId(),
    actorUserId,
    actorRole,
    action,
    resourceType,
    resourceId,
    createdAt: new Date().toISOString(),
  });
  if (store.auditLogs.length > 300) {
    store.auditLogs = store.auditLogs.slice(0, 300);
  }
  saveStore();
}

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Number((2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

// --- Express Setup ---
const app = express();
app.use(express.json({ limit: '10mb' }));

interface AuthedRequest extends Request {
  auth?: AuthClaims;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const claims = verifyToken(header.slice(7));
  if (!claims) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.auth = claims;
  next();
}

function requireRoles(allowed: Role[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    requireAuth(req, res, () => {
      const roles = req.auth?.roles ?? [];
      if (!roles.some((r) => allowed.includes(r))) {
        res.status(403).json({
          error: `This action requires one of these roles: ${allowed.join(', ')}.`,
        });
        return;
      }
      next();
    });
  };
}

// --- Safety Constants ---
const EMERGENCY_PATTERNS: RegExp[] = [
  /\b(chest pain|heart attack|unconscious|not breathing|difficulty breathing|severe bleeding|stroke|seizure|suicid|overdose|choking|cardiac arrest|anaphylaxis)\b/i,
  /(छातीत दुख|हृदयविकार|बेशुद्ध|श्वास घेता येत नाही|अति रक्तस्त्राव|पक्षाघात|झटका)/,
  /(सीने में दर्द|दिल का दौरा|बेहोश|सांस नहीं आ रही|तेज़ खून|लकवा|दौरा)/,
];

const DISCLAIMER_BY_LANG: Record<string, string> = {
  en: 'JeevanCare AI assists healthcare navigation and record organization only. It does not diagnose medical conditions or prescribe/change medications.',
  hi: 'JeevanCare AI केवल स्वास्थ्य सेवाएँ खोजने और जानकारी व्यवस्थित करने में मदद करता है। यह बीमारी का निदान नहीं करता और न ही दवाइयाँ लिखता है।',
  mr: 'JeevanCare AI केवळ आरोग्य सेवा शोधण्यात व माहिती व्यवस्थित करण्यात मदत करते. हे निदान करत नाही किंवा औषधे लिहून देत नाही.',
};

const VERIFIED_GOVT_SCHEMES = [
  {
    code: 'PM-JAY',
    name: 'Ayushman Bharat Pradhan Mantri Jan Arogya Yojana',
    coverage:
      'Health cover up to ₹5 lakh per family per year for secondary and tertiary hospitalization across empanelled public and private hospitals.',
    officialUrl: 'https://pmjay.gov.in',
    state: null,
    maternalOnly: false,
    lowIncomePriority: true,
  },
  {
    code: 'MJPJAY',
    name: 'Mahatma Jyotirao Phule Jan Arogya Yojana',
    coverage:
      'Cashless tertiary and critical care surgical coverage for eligible Maharashtra families at network hospitals.',
    officialUrl: 'https://www.jeevandayee.gov.in',
    state: 'Maharashtra',
    maternalOnly: false,
    lowIncomePriority: false,
  },
  {
    code: 'JSY',
    name: 'Janani Suraksha Yojana',
    coverage:
      'Cash assistance supporting safe institutional delivery for eligible pregnant women in government and accredited private facilities.',
    officialUrl: 'https://nhm.gov.in',
    state: null,
    maternalOnly: true,
    lowIncomePriority: false,
  },
  {
    code: 'PMSMA',
    name: 'Pradhan Mantri Surakshit Matritva Abhiyan',
    coverage:
      'Assured free antenatal check-ups by specialists on the 9th of every month for women in their 2nd and 3rd trimesters.',
    officialUrl: 'https://pmsma.mohfw.gov.in',
    state: null,
    maternalOnly: true,
    lowIncomePriority: false,
  },
];

// --- Routes ---
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    geminiConfigured: Boolean(ai),
    verifiedHospitalsCount: store.hospitals.filter(
      (h) => h.verificationStatus === 'verified'
    ).length,
  });
});

// Auth & DPDP Consent
app.post('/api/auth/register', (req, res) => {
  const { fullName, email, phone, password, role } = req.body ?? {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(fullName || '').trim();
  const cleanPassword = String(password || '');
  const chosenRole = String(role || 'patient') as Role;

  const validRoles: Role[] = [
    'patient',
    'doctor',
    'family_caregiver',
    'hospital_admin',
    'nurse',
    'pharmacist',
    'blood_bank_admin',
    'ambulance_operator',
    'diagnostic_admin',
    'camp_organizer',
    'platform_admin',
  ];

  if (!cleanEmail || !cleanEmail.includes('@')) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (cleanName.length < 2) {
    res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    return;
  }
  if (cleanPassword.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }
  if (!validRoles.includes(chosenRole)) {
    res.status(400).json({ error: 'Invalid role selected.' });
    return;
  }
  if (store.users.some((u) => u.email === cleanEmail)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const user: UserRecord = {
    id: newId(),
    fullName: cleanName,
    email: cleanEmail,
    phone: phone ? String(phone).trim() : undefined,
    passwordHash: hashPassword(cleanPassword),
    roles: [chosenRole],
    preferredLanguage: null,
    createdAt: new Date().toISOString(),
  };
  store.users.push(user);

  const consent: ConsentRecord = {
    id: newId(),
    userId: user.id,
    purpose: 'core_platform_care',
    granted: true,
    noticeVersion: 'DPDP-2025-v1.0',
    grantedAt: new Date().toISOString(),
    revokedAt: null,
  };
  store.consents.push(consent);
  writeAudit(user.id, chosenRole, 'user.registered', 'user', user.id);

  res.status(201).json({
    token: signToken(user),
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      roles: user.roles,
      preferredLanguage: user.preferredLanguage,
    },
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body ?? {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const user = store.users.find((u) => u.email === cleanEmail);
  if (!user || !verifyPassword(String(password || ''), user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  writeAudit(user.id, user.roles.join(','), 'user.login', 'user', user.id);
  res.json({
    token: signToken(user),
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      roles: user.roles,
      preferredLanguage: user.preferredLanguage,
    },
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const user = store.users.find((u) => u.id === req.auth!.sub);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  res.json({
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      roles: user.roles,
      preferredLanguage: user.preferredLanguage,
    },
    consents: store.consents.filter((c) => c.userId === user.id),
  });
});

app.post('/api/auth/consents', requireAuth, (req: AuthedRequest, res) => {
  const { purpose, granted } = req.body ?? {};
  const cleanPurpose = String(purpose || '').trim();
  if (!cleanPurpose) {
    res.status(400).json({ error: 'Consent purpose is required.' });
    return;
  }
  const existing = store.consents.find(
    (c) => c.userId === req.auth!.sub && c.purpose === cleanPurpose
  );
  if (existing) {
    existing.granted = Boolean(granted);
    existing.revokedAt = granted ? null : new Date().toISOString();
    if (granted) existing.grantedAt = new Date().toISOString();
  } else {
    store.consents.push({
      id: newId(),
      userId: req.auth!.sub,
      purpose: cleanPurpose,
      granted: Boolean(granted),
      noticeVersion: 'DPDP-2025-v1.0',
      grantedAt: new Date().toISOString(),
      revokedAt: granted ? null : new Date().toISOString(),
    });
  }
  writeAudit(
    req.auth!.sub,
    req.auth!.roles.join(','),
    granted ? 'consent.granted' : 'consent.revoked',
    'consent',
    cleanPurpose
  );
  res.json({
    consents: store.consents.filter((c) => c.userId === req.auth!.sub),
  });
});

// Hospitals & Onboarding
app.post(
  '/api/hospitals/onboard',
  requireRoles(['hospital_admin', 'platform_admin']),
  (req: AuthedRequest, res) => {
    const b = req.body ?? {};
    if (!b.name || !b.registrationNumber || !b.address || !b.city || !b.contactPhone) {
      res.status(400).json({
        error: 'Name, registration number, address, city, and contact phone are required.',
      });
      return;
    }
    const lat = Number(b.latitude);
    const lng = Number(b.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
      return;
    }
    if (store.hospitals.some((h) => h.registrationNumber === String(b.registrationNumber).trim())) {
      res.status(409).json({ error: 'A hospital with this registration number is already submitted.' });
      return;
    }
    const hospital: HospitalRecord = {
      id: newId(),
      name: String(b.name).trim(),
      category: String(b.category || 'multispecialty'),
      registrationNumber: String(b.registrationNumber).trim(),
      address: String(b.address).trim(),
      city: String(b.city).trim(),
      latitude: lat,
      longitude: lng,
      contactPhone: String(b.contactPhone).trim(),
      emergencyPhone: b.emergencyPhone ? String(b.emergencyPhone).trim() : undefined,
      weekendAvailable: Boolean(b.weekendAvailable),
      facilities: {
        emergency: Boolean(b.facilities?.emergency),
        bloodBank: Boolean(b.facilities?.bloodBank),
        ambulance: Boolean(b.facilities?.ambulance),
        maternityNicu: Boolean(b.facilities?.maternityNicu),
      },
      acceptedGovtSchemes: Array.isArray(b.acceptedGovtSchemes)
        ? b.acceptedGovtSchemes.map(String)
        : [],
      verificationStatus: 'pending',
      verificationDocNote: String(b.verificationDocNote || 'Registration certificate submitted'),
      submittedByUserId: req.auth!.sub,
      createdAt: new Date().toISOString(),
    };
    store.hospitals.push(hospital);
    writeAudit(
      req.auth!.sub,
      req.auth!.roles.join(','),
      'hospital.onboard_submitted',
      'hospital',
      hospital.id
    );
    res.status(201).json({ hospital });
  }
);

app.get('/api/hospitals/discover', (req, res) => {
  const lat = req.query.lat ? Number(req.query.lat) : null;
  const lng = req.query.lng ? Number(req.query.lng) : null;
  const radiusKm = Number(req.query.radiusKm || 50);
  const verified = store.hospitals.filter((h) => h.verificationStatus === 'verified');

  const items = verified
    .map((h) => {
      const distanceKm =
        lat !== null && lng !== null && Number.isFinite(lat) && Number.isFinite(lng)
          ? haversineKm(lat, lng, h.latitude, h.longitude)
          : null;
      return { ...h, distanceKm };
    })
    .filter((h) => h.distanceKm === null || h.distanceKm <= radiusKm)
    .sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));

  res.json({ hospitals: items, emergencyHelpline: '112' });
});

app.get('/api/hospitals/:id/beds', (req, res) => {
  const hospital = store.hospitals.find(
    (h) => h.id === req.params.id && h.verificationStatus === 'verified'
  );
  if (!hospital) {
    res.status(404).json({ error: 'Verified hospital not found.' });
    return;
  }
  const updates = store.bedUpdates
    .filter((u) => u.hospitalId === hospital.id)
    .sort((a, b) => Date.parse(b.reportedAt) - Date.parse(a.reportedAt));

  if (updates.length === 0) {
    res.json({
      hospitalId: hospital.id,
      hospitalName: hospital.name,
      availabilityStatus: 'live_data_unavailable',
      beds: [],
      manualContactPhone: hospital.emergencyPhone || hospital.contactPhone,
      disclaimer:
        'Live bed telemetry is not reported by this hospital. Call directly before transit; never assume admission without confirmation.',
    });
    return;
  }

  const now = Date.now();
  const STALE_MS = 120 * 60 * 1000;
  const latestMap = new Map<string, BedUpdateRecord>();
  for (const u of updates) {
    if (!latestMap.has(u.bedType)) latestMap.set(u.bedType, u);
  }
  const beds = Array.from(latestMap.values()).map((u) => {
    const isStale = now - Date.parse(u.reportedAt) > STALE_MS;
    return {
      bedType: u.bedType,
      totalBeds: u.totalBeds,
      availableBeds: isStale ? null : u.availableBeds,
      lastUpdated: u.reportedAt,
      isStale,
    };
  });

  res.json({
    hospitalId: hospital.id,
    hospitalName: hospital.name,
    availabilityStatus: 'reported',
    beds,
    manualContactPhone: hospital.emergencyPhone || hospital.contactPhone,
    disclaimer:
      'Bed counts reflect last hospital-reported timestamp and do not guarantee admission before hospital confirmation.',
  });
});

app.post(
  '/api/hospitals/:id/beds',
  requireRoles(['hospital_admin', 'nurse', 'platform_admin']),
  (req: AuthedRequest, res) => {
    const hospital = store.hospitals.find((h) => h.id === req.params.id);
    if (!hospital) {
      res.status(404).json({ error: 'Hospital not found.' });
      return;
    }
    const bedType = String(req.body?.bedType || '').trim();
    const totalBeds = Number(req.body?.totalBeds);
    const availableBeds = Number(req.body?.availableBeds);
    if (!bedType || !Number.isFinite(totalBeds) || !Number.isFinite(availableBeds)) {
      res.status(400).json({ error: 'Valid bedType, totalBeds, and availableBeds are required.' });
      return;
    }
    if (availableBeds < 0 || totalBeds < 0 || availableBeds > totalBeds) {
      res.status(400).json({ error: 'Available beds must be between 0 and total beds.' });
      return;
    }
    const update: BedUpdateRecord = {
      id: newId(),
      hospitalId: hospital.id,
      bedType,
      totalBeds,
      availableBeds,
      updatedByUserId: req.auth!.sub,
      reportedAt: new Date().toISOString(),
    };
    store.bedUpdates.push(update);
    writeAudit(req.auth!.sub, req.auth!.roles.join(','), 'hospital.beds_updated', 'hospital', hospital.id);
    res.status(201).json({ update });
  }
);

// Doctors & Onboarding
app.post(
  '/api/doctors/onboard',
  requireRoles(['doctor', 'platform_admin']),
  (req: AuthedRequest, res) => {
    const b = req.body ?? {};
    if (!b.fullName || !b.medicalRegNumber || !b.specialty) {
      res.status(400).json({ error: 'Doctor name, medical registration number, and specialty are required.' });
      return;
    }
    if (store.doctors.some((d) => d.medicalRegNumber === String(b.medicalRegNumber).trim())) {
      res.status(409).json({ error: 'A doctor with this medical registration number already exists.' });
      return;
    }
    const doctor: DoctorRecord = {
      id: newId(),
      userId: req.auth!.sub,
      fullName: String(b.fullName).trim(),
      primaryHospitalId: b.primaryHospitalId || null,
      medicalRegNumber: String(b.medicalRegNumber).trim(),
      specialty: String(b.specialty).trim(),
      experienceYears: Math.max(0, Number(b.experienceYears || 0)),
      consultationFeeInr: b.consultationFeeInr ? Number(b.consultationFeeInr) : null,
      weekendAvailable: Boolean(b.weekendAvailable),
      languagesSpoken: Array.isArray(b.languagesSpoken) ? b.languagesSpoken.map(String) : ['en', 'hi', 'mr'],
      verificationStatus: 'pending',
      createdAt: new Date().toISOString(),
    };
    store.doctors.push(doctor);
    writeAudit(req.auth!.sub, req.auth!.roles.join(','), 'doctor.onboard_submitted', 'doctor', doctor.id);
    res.status(201).json({ doctor });
  }
);

app.get('/api/doctors/discover', (req, res) => {
  const specialty = String(req.query.specialty || '').trim().toLowerCase();
  const docs = store.doctors
    .filter((d) => d.verificationStatus === 'verified')
    .filter((d) => !specialty || d.specialty.toLowerCase().includes(specialty))
    .map((d) => {
      const hosp = d.primaryHospitalId
        ? store.hospitals.find((h) => h.id === d.primaryHospitalId)
        : null;
      return { ...d, hospitalName: hosp?.name ?? null, city: hosp?.city ?? null };
    });
  res.json({ doctors: docs });
});

// Admin Verification Queue
app.get(
  '/api/admin/queue',
  requireRoles(['platform_admin']),
  (_req, res) => {
    res.json({
      hospitals: store.hospitals,
      doctors: store.doctors,
      auditLogs: store.auditLogs.slice(0, 50),
    });
  }
);

app.post(
  '/api/admin/hospitals/:id/verify',
  requireRoles(['platform_admin']),
  (req: AuthedRequest, res) => {
    const h = store.hospitals.find((item) => item.id === req.params.id);
    if (!h) {
      res.status(404).json({ error: 'Hospital not found.' });
      return;
    }
    const status = req.body?.status === 'rejected' ? 'rejected' : 'verified';
    h.verificationStatus = status;
    if (status === 'verified') h.verifiedAt = new Date().toISOString();
    writeAudit(req.auth!.sub, 'platform_admin', `hospital.${status}`, 'hospital', h.id);
    res.json({ hospital: h });
  }
);

app.post(
  '/api/admin/doctors/:id/verify',
  requireRoles(['platform_admin']),
  (req: AuthedRequest, res) => {
    const d = store.doctors.find((item) => item.id === req.params.id);
    if (!d) {
      res.status(404).json({ error: 'Doctor not found.' });
      return;
    }
    const status = req.body?.status === 'rejected' ? 'rejected' : 'verified';
    d.verificationStatus = status;
    if (status === 'verified') d.verifiedAt = new Date().toISOString();
    writeAudit(req.auth!.sub, 'platform_admin', `doctor.${status}`, 'doctor', d.id);
    res.json({ doctor: d });
  }
);

// Appointments & Queue Tokens
app.post('/api/appointments', requireAuth, (req: AuthedRequest, res) => {
  const { doctorId, hospitalId, scheduledAt } = req.body ?? {};
  const doc = store.doctors.find(
    (d) => d.id === doctorId && d.verificationStatus === 'verified'
  );
  if (!doc) {
    res.status(404).json({ error: 'Verified doctor not found.' });
    return;
  }
  const hosp = store.hospitals.find((h) => h.id === (hospitalId || doc.primaryHospitalId));
  const queueToken =
    store.appointments.filter((a) => a.doctorId === doc.id).length + 1;
  const appt: AppointmentRecord = {
    id: newId(),
    patientUserId: req.auth!.sub,
    patientName: req.auth!.fullName,
    doctorId: doc.id,
    doctorName: doc.fullName,
    hospitalId: hosp?.id ?? '',
    hospitalName: hosp?.name ?? 'Independent Practice',
    scheduledAt: scheduledAt || new Date().toISOString(),
    queueToken,
    status: 'booked',
    createdAt: new Date().toISOString(),
  };
  store.appointments.unshift(appt);
  writeAudit(req.auth!.sub, req.auth!.roles.join(','), 'appointment.booked', 'appointment', appt.id);
  res.status(201).json({ appointment: appt });
});

app.get('/api/appointments/me', requireAuth, (req: AuthedRequest, res) => {
  const isDoctor = req.auth!.roles.includes('doctor');
  const myDocIds = store.doctors
    .filter((d) => d.userId === req.auth!.sub)
    .map((d) => d.id);
  const appointments = store.appointments.filter(
    (a) =>
      a.patientUserId === req.auth!.sub ||
      (isDoctor && myDocIds.includes(a.doctorId))
  );
  res.json({ appointments });
});

// Prescriptions (strictly verified doctor only)
app.post(
  '/api/prescriptions',
  requireRoles(['doctor']),
  (req: AuthedRequest, res) => {
    const doc = store.doctors.find(
      (d) => d.userId === req.auth!.sub && d.verificationStatus === 'verified'
    );
    if (!doc) {
      res.status(403).json({
        error: 'Only Platform-Admin-verified doctors can approve and issue prescriptions.',
      });
      return;
    }
    const { patientEmail, medicines, clinicalNotes } = req.body ?? {};
    const targetUser = store.users.find(
      (u) => u.email === String(patientEmail || '').trim().toLowerCase()
    );
    if (!Array.isArray(medicines) || medicines.length === 0) {
      res.status(400).json({ error: 'Include at least one medicine entry.' });
      return;
    }
    const rx: PrescriptionRecord = {
      id: newId(),
      patientUserId: targetUser?.id ?? 'external-patient',
      patientEmail: String(patientEmail || '').trim().toLowerCase(),
      approvedByDoctorId: doc.id,
      approvedByDoctorName: doc.fullName,
      medicines: medicines.map((m) => ({
        name: String(m.name || ''),
        dosage: String(m.dosage || ''),
        schedule: String(m.schedule || ''),
      })),
      clinicalNotes: clinicalNotes ? String(clinicalNotes) : undefined,
      doctorApprovedAt: new Date().toISOString(),
    };
    store.prescriptions.unshift(rx);
    writeAudit(req.auth!.sub, 'doctor', 'prescription.approved', 'prescription', rx.id);
    res.status(201).json({ prescription: rx });
  }
);

app.get('/api/prescriptions/me', requireAuth, (req: AuthedRequest, res) => {
  const rx = store.prescriptions.filter(
    (p) =>
      p.patientUserId === req.auth!.sub ||
      p.patientEmail === req.auth!.email ||
      store.doctors.some(
        (d) => d.userId === req.auth!.sub && d.id === p.approvedByDoctorId
      )
  );
  res.json({ prescriptions: rx });
});

// Admissions (Hospital Admin / Nurse / Doctor)
app.post(
  '/api/admissions',
  requireRoles(['hospital_admin', 'nurse', 'doctor']),
  (req: AuthedRequest, res) => {
    const { patientName, hospitalId, ward, bedLabel } = req.body ?? {};
    if (!patientName || !ward || !bedLabel) {
      res.status(400).json({ error: 'Patient name, ward, and bed label are required.' });
      return;
    }
    const adm: AdmissionRecord = {
      id: newId(),
      patientUserId: req.auth!.sub,
      patientName: String(patientName).trim(),
      hospitalId: String(hospitalId || ''),
      ward: String(ward).trim(),
      bedLabel: String(bedLabel).trim(),
      status: 'admitted',
      updatedAt: new Date().toISOString(),
    };
    store.admissions.unshift(adm);
    writeAudit(req.auth!.sub, req.auth!.roles.join(','), 'admission.created', 'admission', adm.id);
    res.status(201).json({ admission: adm });
  }
);

app.get(
  '/api/admissions',
  requireRoles(['hospital_admin', 'nurse', 'doctor', 'platform_admin']),
  (_req, res) => {
    res.json({ admissions: store.admissions });
  }
);

app.patch(
  '/api/admissions/:id',
  requireRoles(['hospital_admin', 'nurse', 'doctor']),
  (req: AuthedRequest, res) => {
    const adm = store.admissions.find((a) => a.id === req.params.id);
    if (!adm) {
      res.status(404).json({ error: 'Admission record not found.' });
      return;
    }
    adm.status = String(req.body?.status || adm.status);
    if (req.body?.dischargeSummary) adm.dischargeSummary = String(req.body.dischargeSummary);
    adm.updatedAt = new Date().toISOString();
    writeAudit(req.auth!.sub, req.auth!.roles.join(','), `admission.${adm.status}`, 'admission', adm.id);
    res.json({ admission: adm });
  }
);

// Community Health Camps
app.get('/api/camps', (_req, res) => {
  res.json({ camps: store.camps });
});

app.post(
  '/api/camps',
  requireRoles(['hospital_admin', 'camp_organizer', 'platform_admin']),
  (req: AuthedRequest, res) => {
    const { title, campType, location, startsAt, totalSlots, freeMedicines } = req.body ?? {};
    if (!title || !location || !startsAt) {
      res.status(400).json({ error: 'Title, location, and start date/time are required.' });
      return;
    }
    const slots = Math.max(1, Number(totalSlots || 50));
    const camp: HealthCampRecord = {
      id: newId(),
      title: String(title).trim(),
      campType: String(campType || 'General Health Checkup').trim(),
      organizerName: req.auth!.fullName,
      location: String(location).trim(),
      startsAt: String(startsAt),
      totalSlots: slots,
      availableSlots: slots,
      freeMedicines: Boolean(freeMedicines),
      createdByUserId: req.auth!.sub,
      createdAt: new Date().toISOString(),
    };
    store.camps.unshift(camp);
    writeAudit(req.auth!.sub, req.auth!.roles.join(','), 'camp.published', 'camp', camp.id);
    res.status(201).json({ camp });
  }
);

app.post('/api/camps/:id/register', requireAuth, (req: AuthedRequest, res) => {
  const camp = store.camps.find((c) => c.id === req.params.id);
  if (!camp) {
    res.status(404).json({ error: 'Health camp not found.' });
    return;
  }
  if (camp.availableSlots <= 0) {
    res.status(400).json({ error: 'All slots for this camp are filled.' });
    return;
  }
  if (store.campRegistrations.some((r) => r.campId === camp.id && r.userId === req.auth!.sub)) {
    res.status(409).json({ error: 'You are already registered for this camp.' });
    return;
  }
  camp.availableSlots -= 1;
  const reg: CampRegistrationRecord = {
    id: newId(),
    campId: camp.id,
    userId: req.auth!.sub,
    userName: req.auth!.fullName,
    registeredAt: new Date().toISOString(),
  };
  store.campRegistrations.push(reg);
  writeAudit(req.auth!.sub, req.auth!.roles.join(','), 'camp.registered', 'camp', camp.id);
  res.status(201).json({ registration: reg, camp });
});

// Government Schemes Pre-screener
app.get('/api/schemes/check', (req, res) => {
  const state = String(req.query.state || 'Maharashtra');
  const pregnant = req.query.pregnant === 'true';
  const lowIncome = req.query.lowIncome === 'true';

  const matches = VERIFIED_GOVT_SCHEMES.filter((s) => {
    if (s.state && s.state.toLowerCase() !== state.toLowerCase()) return false;
    if (s.maternalOnly && !pregnant) return false;
    if (s.lowIncomePriority && !lowIncome) return false;
    return true;
  });

  res.json({
    schemes: matches,
    officialVerificationRequired: true,
    disclaimer:
      'Pre-screening is informational only. Final eligibility and cashless benefits depend on official government portal verification and hospital empanelment.',
  });
});

// Blood Bank Network
app.post(
  '/api/blood-banks',
  requireRoles(['blood_bank_admin', 'platform_admin']),
  (req: AuthedRequest, res) => {
    const { name, city, contactPhone, bloodGroup, unitsAvailable } = req.body ?? {};
    if (!name || !city || !contactPhone) {
      res.status(400).json({ error: 'Blood bank name, city, and contact phone are required.' });
      return;
    }
    const bank: BloodBankRecord = {
      id: newId(),
      name: String(name).trim(),
      city: String(city).trim(),
      contactPhone: String(contactPhone).trim(),
      verificationStatus: 'verified',
      createdByUserId: req.auth!.sub,
      createdAt: new Date().toISOString(),
    };
    store.bloodBanks.push(bank);
    if (bloodGroup && Number(unitsAvailable) >= 0) {
      store.bloodInventory.push({
        id: newId(),
        bloodBankId: bank.id,
        bloodGroup: String(bloodGroup),
        unitsAvailable: Number(unitsAvailable),
        updatedByUserId: req.auth!.sub,
        updatedAt: new Date().toISOString(),
      });
    }
    writeAudit(req.auth!.sub, req.auth!.roles.join(','), 'blood_bank.updated', 'blood_bank', bank.id);
    res.status(201).json({ bloodBank: bank });
  }
);

app.get('/api/blood-banks/search', (req, res) => {
  const bloodGroup = String(req.query.bloodGroup || '').trim();
  const rows = store.bloodInventory
    .filter((inv) => (!bloodGroup || inv.bloodGroup === bloodGroup) && inv.unitsAvailable > 0)
    .map((inv) => {
      const bank = store.bloodBanks.find((b) => b.id === inv.bloodBankId);
      return bank
        ? {
            id: inv.id,
            bloodBankName: bank.name,
            city: bank.city,
            contactPhone: bank.contactPhone,
            bloodGroup: inv.bloodGroup,
            unitsAvailable: inv.unitsAvailable,
            updatedAt: inv.updatedAt,
          }
        : null;
    })
    .filter(Boolean);

  res.json({
    results: rows,
    status: rows.length > 0 ? 'reported' : 'no_verified_stock_reported',
    disclaimer:
      'Always call the blood bank directly to verify compatibility, cross-matching, and live availability before transit.',
  });
});

// Ambulance Requests (non-dispatch coordination alongside 112)
app.post('/api/ambulance/request', requireAuth, (req: AuthedRequest, res) => {
  const { pickupAddress, contactPhone, notes, latitude, longitude } = req.body ?? {};
  if (!pickupAddress || !contactPhone) {
    res.status(400).json({ error: 'Pickup address and contact phone are required.' });
    return;
  }
  const reqRecord: AmbulanceRequestRecord = {
    id: newId(),
    patientUserId: req.auth!.sub,
    patientName: req.auth!.fullName,
    pickupAddress: String(pickupAddress).trim(),
    contactPhone: String(contactPhone).trim(),
    notes: notes ? String(notes).trim() : undefined,
    latitude: typeof latitude === 'number' ? latitude : null,
    longitude: typeof longitude === 'number' ? longitude : null,
    status: 'REQUESTED',
    createdAt: new Date().toISOString(),
  };
  store.ambulanceRequests.unshift(reqRecord);
  writeAudit(
    req.auth!.sub,
    req.auth!.roles.join(','),
    'ambulance.requested',
    'ambulance_request',
    reqRecord.id
  );
  res.status(201).json({
    request: reqRecord,
    emergencyHelpline: '112',
    notice:
      'For life-threatening emergencies in India, immediately call 112 directly. This request is logged for participating operator follow-up only.',
  });
});

app.get('/api/ambulance/requests', requireAuth, (req: AuthedRequest, res) => {
  const canSeeAll = req.auth!.roles.some((r) =>
    ['ambulance_operator', 'hospital_admin', 'platform_admin'].includes(r)
  );
  const requests = canSeeAll
    ? store.ambulanceRequests
    : store.ambulanceRequests.filter((r) => r.patientUserId === req.auth!.sub);
  res.json({ requests });
});

// Maternal, Newborn & Health Twin
app.get('/api/health-twin/me', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.auth!.sub;
  res.json({
    pregnancies: store.pregnancies.filter((p) => p.userId === uid),
    vaccinations: store.vaccinations.filter((v) => v.userId === uid),
    measurements: store.measurements.filter((m) => m.userId === uid),
    appointmentsCount: store.appointments.filter((a) => a.patientUserId === uid).length,
    prescriptionsCount: store.prescriptions.filter(
      (p) => p.patientUserId === uid || p.patientEmail === req.auth!.email
    ).length,
  });
});

app.post('/api/maternal/pregnancy', requireAuth, (req: AuthedRequest, res) => {
  const weeks = Number(req.body?.gestationWeeks);
  if (!Number.isFinite(weeks) || weeks < 1 || weeks > 42) {
    res.status(400).json({ error: 'Gestation weeks must be between 1 and 42.' });
    return;
  }
  const rec: PregnancyRecord = {
    id: newId(),
    userId: req.auth!.sub,
    gestationWeeks: weeks,
    highRisk: Boolean(req.body?.highRisk),
    nextAncDate: String(req.body?.nextAncDate || ''),
    createdAt: new Date().toISOString(),
  };
  store.pregnancies.unshift(rec);
  saveStore();
  res.status(201).json({ pregnancy: rec });
});

app.post('/api/maternal/vaccinations', requireAuth, (req: AuthedRequest, res) => {
  const { babyName, vaccineName, dueDate } = req.body ?? {};
  if (!babyName || !vaccineName || !dueDate) {
    res.status(400).json({ error: 'Baby name, vaccine name, and due date are required.' });
    return;
  }
  const rec: VaccinationRecord = {
    id: newId(),
    userId: req.auth!.sub,
    babyName: String(babyName).trim(),
    vaccineName: String(vaccineName).trim(),
    dueDate: String(dueDate),
    completed: false,
    createdAt: new Date().toISOString(),
  };
  store.vaccinations.unshift(rec);
  saveStore();
  res.status(201).json({ vaccination: rec });
});

app.patch('/api/maternal/vaccinations/:id', requireAuth, (req: AuthedRequest, res) => {
  const rec = store.vaccinations.find(
    (v) => v.id === req.params.id && v.userId === req.auth!.sub
  );
  if (!rec) {
    res.status(404).json({ error: 'Vaccination reminder not found.' });
    return;
  }
  rec.completed = Boolean(req.body?.completed);
  saveStore();
  res.json({ vaccination: rec });
});

app.post('/api/health-twin/measurements', requireAuth, (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  const rec: HealthMeasurementRecord = {
    id: newId(),
    userId: req.auth!.sub,
    bpSystolic: b.bpSystolic ? Number(b.bpSystolic) : null,
    bpDiastolic: b.bpDiastolic ? Number(b.bpDiastolic) : null,
    glucoseMgdl: b.glucoseMgdl ? Number(b.glucoseMgdl) : null,
    weightKg: b.weightKg ? Number(b.weightKg) : null,
    recordedAt: new Date().toISOString(),
  };
  store.measurements.unshift(rec);
  saveStore();
  res.status(201).json({ measurement: rec });
});

// AI Saathi (Hard emergency gate + Gemini Interactions API)
app.post('/api/saathi/ask', async (req, res) => {
  const utterance = String(req.body?.utterance || '').trim();
  const language = String(req.body?.language || 'en');
  const lat = typeof req.body?.lat === 'number' ? req.body.lat : null;
  const lng = typeof req.body?.lng === 'number' ? req.body.lng : null;

  if (!utterance) {
    res.status(400).json({ error: 'Please enter or speak your healthcare navigation request.' });
    return;
  }

  const disclaimer = DISCLAIMER_BY_LANG[language] ?? DISCLAIMER_BY_LANG.en;

  // 1. Hard deterministic emergency red-flag gate (never delegated solely to an LLM)
  if (EMERGENCY_PATTERNS.some((p) => p.test(utterance))) {
    const nearbyVerified = store.hospitals
      .filter((h) => h.verificationStatus === 'verified' && h.facilities.emergency)
      .map((h) => ({
        id: h.id,
        name: h.name,
        phone: h.emergencyPhone || h.contactPhone,
        distanceKm:
          lat !== null && lng !== null
            ? haversineKm(lat, lng, h.latitude, h.longitude)
            : null,
      }))
      .sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999))
      .slice(0, 3);

    const msg =
      language === 'mr'
        ? 'तात्काळ वैद्यकीय मदतीसाठी कृपया लगेच ११२ (112) वर कॉल करा आणि जवळच्या आपत्कालीन रुग्णालयात जा.'
        : language === 'hi'
        ? 'गंभीर आपातकालीन संकेत मिले हैं। कृपया तुरंत 112 पर कॉल करें और निकटतम आपातकालीन अस्पताल से संपर्क करें।'
        : 'Potential emergency detected. Please call India Emergency Helpline 112 immediately and proceed to the nearest emergency hospital.';

    res.json({
      language,
      actionType: 'emergency_escalation',
      reply: msg,
      suggestedTab: 'emergency',
      suggestedSearch: { kind: 'hospital', specialty: 'emergency' },
      verifiedMatches: nearbyVerified,
      requiresEmergencyEscalation: true,
      emergencyNumber: '112',
      disclaimer,
    });
    return;
  }

  // 2. Match JeevanCare verified registry records for context
  const specialtyMatches = store.doctors
    .filter((d) => d.verificationStatus === 'verified')
    .filter((d) => utterance.toLowerCase().includes(d.specialty.toLowerCase().split(' ')[0]));

  if (!ai) {
    res.status(503).json({
      error: 'AI Saathi is not configured on this server (missing GEMINI_API_KEY).',
    });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction: `You are JeevanCare AI Saathi, a calm, accessible, multilingual Indian healthcare navigation assistant.
Respond concisely in the user's selected language code: "${language}" (e.g., mr = Marathi, hi = Hindi, en = English, gu = Gujarati, ta = Tamil, te = Telugu, kn = Kannada, bn = Bengali, ml = Malayalam, pa = Punjabi).
STRICT SAFETY RULES:
1. NEVER diagnose medical conditions or suggest that the user definitely has a disease.
2. NEVER prescribe medications or recommend specific drug dosages.
3. NEVER invent fake hospital names, fake doctor names, fake phone numbers, or fake bed counts.
4. Help the user navigate: finding nearby verified/Google hospitals or specialists, understanding India government health schemes (PM-JAY, MJPJAY, JSY, PMSMA), preparing questions for a doctor, or reminding them about camps/maternal care.
5. Set suggestedSearch.specialty if the user mentions a specialist (like "orthopaedic", "cardiologist", "maternity", "pediatrician", "dentist", "eye").`,
      input: `User utterance: ${utterance}
Verified doctors currently in registry: ${specialtyMatches.length}
Available camps count: ${store.camps.length}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            reply: {
              type: 'string',
              description: 'Helpful, calm navigation reply in the user language (2-4 short sentences).',
            },
            actionType: {
              type: 'string',
              enum: [
                'discover_doctors',
                'discover_hospitals',
                'discover_camps',
                'explain_govt_scheme',
                'general_navigation',
              ],
            },
            suggestedTab: {
              type: 'string',
              enum: ['discover', 'care', 'emergency', 'portals'],
            },
            searchKind: {
              type: 'string',
              enum: ['hospital', 'doctor', 'pharmacy', 'dentist', 'physiotherapist'],
            },
            searchSpecialty: {
              type: 'string',
              description: 'English search term for Google Places specialty search, or empty string.',
            },
          },
          required: ['reply', 'actionType', 'suggestedTab'],
        },
      },
    });

    const raw = interaction.output_text?.trim() || '{}';
    const parsed = JSON.parse(raw) as {
      reply?: string;
      actionType?: string;
      suggestedTab?: string;
      searchKind?: string;
      searchSpecialty?: string;
    };

    res.json({
      language,
      actionType: parsed.actionType || 'general_navigation',
      reply: parsed.reply || 'I can help you locate nearby verified hospitals, specialists, health camps, or government schemes.',
      suggestedTab: parsed.suggestedTab || 'discover',
      suggestedSearch: parsed.searchSpecialty
        ? {
            kind: parsed.searchKind || 'doctor',
            specialty: parsed.searchSpecialty,
          }
        : null,
      verifiedMatches: specialtyMatches.map((d) => ({
        id: d.id,
        name: d.fullName,
        specialty: d.specialty,
      })),
      requiresEmergencyEscalation: false,
      emergencyNumber: null,
      disclaimer,
    });
  } catch (err: any) {
    console.error('AI Saathi Gemini error:', err);
    res.status(502).json({
      error: err?.message || 'Unable to process AI Saathi request right now.',
    });
  }
});

// OCR Prescription Draft Reader (strictly unverified draft; never infers dosages)
app.post('/api/ocr/prescription-draft', async (req, res) => {
  const { imageBase64, mimeType, rawText, language } = req.body ?? {};
  if (!imageBase64 && !rawText) {
    res.status(400).json({ error: 'Upload a prescription image or paste text to inspect.' });
    return;
  }

  if (rawText && !imageBase64) {
    const lines = String(rawText)
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    res.json({
      status: 'unverified_ocr_draft',
      extractedLines: lines,
      lowConfidenceNotes: 'Text was submitted manually. Have a verified doctor or pharmacist confirm dosages.',
      requiresDoctorVerification: true,
      warning:
        'Unverified draft: JeevanCare AI never infers missing dosages or alters prescriptions. Confirm every line with a registered doctor or pharmacist.',
    });
    return;
  }

  if (!ai) {
    res.status(503).json({
      error: 'Prescription OCR service is unavailable (missing GEMINI_API_KEY).',
    });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction: `You transcribe visible text from a prescription or medical document image strictly as an UNVERIFIED DRAFT.
Rules:
1. Transcribe ONLY clearly legible words/lines.
2. Mark illegible or uncertain words as "[UNCLEAR - VERIFY WITH DOCTOR]".
3. NEVER guess, complete, or infer missing medicine names, dosages, or frequencies.
4. Provide a short plain-language summary of warnings in language code "${language || 'en'}".`,
      input: [
        {
          type: 'image',
          mime_type: mimeType || 'image/jpeg',
          data: String(imageBase64),
        },
        {
          type: 'text',
          text: 'Transcribe visible lines accurately without guessing unclear handwriting. Flag any unclear dosage.',
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            extractedLines: {
              type: 'array',
              items: { type: 'string' },
            },
            lowConfidenceNotes: {
              type: 'string',
            },
          },
          required: ['extractedLines', 'lowConfidenceNotes'],
        },
      },
    });
    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json({
      status: 'unverified_ocr_draft',
      extractedLines: Array.isArray(parsed.extractedLines) ? parsed.extractedLines : [],
      lowConfidenceNotes: parsed.lowConfidenceNotes || 'Please confirm all details with your doctor.',
      requiresDoctorVerification: true,
      warning:
        'Unverified draft: JeevanCare AI never infers missing dosages or alters prescriptions. Confirm every line with a registered doctor or pharmacist.',
    });
  } catch (err: any) {
    console.error('Prescription OCR error:', err);
    res.status(502).json({
      error: err?.message || 'Unable to transcribe prescription image.',
    });
  }
});

// --- Frontend Serving ---
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JeevanCare AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
