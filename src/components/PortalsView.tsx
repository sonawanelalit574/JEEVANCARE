import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { ROLE_OPTIONS, Role, VerifiedHospital } from '../types';

export const PortalsView: React.FC = () => {
  const { user, token, setSession, logout, userCoords } = useApp();

  // Auth form
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('patient');
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [consents, setConsents] = useState<any[]>([]);

  // Hospital Onboarding
  const [hospName, setHospName] = useState('');
  const [hospReg, setHospReg] = useState('');
  const [hospAddr, setHospAddr] = useState('');
  const [hospCity, setHospCity] = useState('Pune');
  const [hospPhone, setHospPhone] = useState('');
  const [hospMsg, setHospMsg] = useState<string | null>(null);

  // Doctor Onboarding
  const [docName, setDocName] = useState('');
  const [docReg, setDocReg] = useState('');
  const [docSpec, setDocSpec] = useState('Orthopaedic Specialist');
  const [docExp, setDocExp] = useState(8);
  const [docMsg, setDocMsg] = useState<string | null>(null);

  // Admin Queue
  const [adminQueue, setAdminQueue] = useState<{
    hospitals: VerifiedHospital[];
    doctors: any[];
    auditLogs: any[];
  } | null>(null);

  // Bed Update Form
  const [bedHospitalId, setBedHospitalId] = useState('');
  const [bedType, setBedType] = useState('icu');
  const [totalBeds, setTotalBeds] = useState(12);
  const [availableBeds, setAvailableBeds] = useState(4);
  const [bedMsg, setBedMsg] = useState<string | null>(null);

  // Doctor Prescription Form (verified-doctor locked)
  const [rxPatientEmail, setRxPatientEmail] = useState('');
  const [rxMedName, setRxMedName] = useState('');
  const [rxDosage, setRxDosage] = useState('');
  const [rxSchedule, setRxSchedule] = useState('Morning / Night after meals');
  const [rxMsg, setRxMsg] = useState<string | null>(null);
  const [myPrescriptions, setMyPrescriptions] = useState<any[]>([]);

  // Admissions
  const [admissions, setAdmissions] = useState<any[]>([]);
  const [admPatient, setAdmPatient] = useState('');
  const [admWard, setAdmWard] = useState('Ortho-1');
  const [admBed, setAdmBed] = useState('B4');

  const isAdmin = user?.roles.includes('platform_admin');
  const isHospitalStaff = user?.roles.some((r) =>
    ['hospital_admin', 'nurse', 'doctor', 'platform_admin'].includes(r)
  );
  const isDoctor = user?.roles.includes('doctor');

  const loadAccountData = () => {
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };
    fetch('/api/auth/me', { headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setConsents(d?.consents ?? []))
      .catch(() => {});
    fetch('/api/prescriptions/me', { headers })
      .then((r) => (r.ok ? r.json() : { prescriptions: [] }))
      .then((d) => setMyPrescriptions(d.prescriptions ?? []))
      .catch(() => {});
    if (isAdmin) {
      fetch('/api/admin/queue', { headers })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => setAdminQueue(d))
        .catch(() => {});
    }
    if (isHospitalStaff) {
      fetch('/api/admissions', { headers })
        .then((r) => (r.ok ? r.json() : { admissions: [] }))
        .then((d) => setAdmissions(d.admissions ?? []))
        .catch(() => {});
    }
  };

  useEffect(() => {
    loadAccountData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user?.id]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthErr(null);
    const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
    const body =
      authMode === 'register'
        ? { fullName, email, password, role }
        : { email, password };
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) return setAuthErr(data.error || 'Authentication failed.');
    setSession(data.token, data.user);
    setPassword('');
  };

  const toggleConsent = async (purpose: string, nextGranted: boolean) => {
    if (!token) return;
    const res = await fetch('/api/auth/consents', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ purpose, granted: nextGranted }),
    });
    const data = await res.json();
    if (res.ok) setConsents(data.consents ?? []);
  };

  const submitHospital = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setHospMsg(null);
    const res = await fetch('/api/hospitals/onboard', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: hospName,
        category: 'multispecialty',
        registrationNumber: hospReg,
        address: hospAddr,
        city: hospCity,
        latitude: userCoords?.lat ?? 18.5204,
        longitude: userCoords?.lng ?? 73.8567,
        contactPhone: hospPhone,
        emergencyPhone: hospPhone,
        weekendAvailable: true,
        facilities: { emergency: true, bloodBank: true, ambulance: true, maternityNicu: true },
      }),
    });
    const data = await res.json();
    if (!res.ok) return setHospMsg(data.error || 'Hospital submission failed.');
    setHospName('');
    setHospReg('');
    setHospAddr('');
    setHospPhone('');
    setBedHospitalId(data.hospital.id);
    setHospMsg('Submitted as pending. It stays hidden from public discovery until verified by a Platform Admin.');
    loadAccountData();
  };

  const submitDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setDocMsg(null);
    const res = await fetch('/api/doctors/onboard', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        fullName: docName,
        medicalRegNumber: docReg,
        specialty: docSpec,
        experienceYears: docExp,
      }),
    });
    const data = await res.json();
    if (!res.ok) return setDocMsg(data.error || 'Doctor submission failed.');
    setDocName('');
    setDocReg('');
    setDocMsg('Submitted as pending verification by Platform Admin.');
    loadAccountData();
  };

  const verifyEntity = async (type: 'hospitals' | 'doctors', id: string) => {
    if (!token) return;
    await fetch(`/api/admin/${type}/${id}/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: 'verified' }),
    });
    loadAccountData();
  };

  const updateBeds = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !bedHospitalId) return;
    const res = await fetch(`/api/hospitals/${bedHospitalId}/beds`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ bedType, totalBeds, availableBeds }),
    });
    const data = await res.json();
    setBedMsg(res.ok ? 'Bed count updated with live timestamp.' : data.error);
  };

  const issuePrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const res = await fetch('/api/prescriptions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        patientEmail: rxPatientEmail,
        medicines: [{ name: rxMedName, dosage: rxDosage, schedule: rxSchedule }],
      }),
    });
    const data = await res.json();
    setRxMsg(res.ok ? 'Prescription approved and signed by verified doctor.' : data.error);
    if (res.ok) {
      setRxMedName('');
      setRxDosage('');
      loadAccountData();
    }
  };

  const createAdmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const res = await fetch('/api/admissions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ patientName: admPatient, ward: admWard, bedLabel: admBed }),
    });
    if (res.ok) {
      setAdmPatient('');
      loadAccountData();
    }
  };

  const dischargePatient = async (id: string) => {
    if (!token) return;
    await fetch(`/api/admissions/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: 'discharged' }),
    });
    loadAccountData();
  };

  if (!user) {
    return (
      <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-slate-900">
            Role Portal & DPDP Account
          </h1>
          <p className="text-xs text-slate-600">
            Register with any of the 11 healthcare ecosystem roles to onboard hospitals, verify facilities, publish health camps, report live beds, or manage consent.
          </p>
        </div>

        <div className="flex gap-1 p-1 bg-slate-100 rounded-lg">
          {(['register', 'login'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setAuthMode(m);
                setAuthErr(null);
              }}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors ${
                authMode === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {m === 'register' ? 'Create Account' : 'Sign In'}
            </button>
          ))}
        </div>

        {authErr && (
          <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-900 text-xs">
            {authErr}
          </div>
        )}

        <form onSubmit={handleAuth} className="space-y-3">
          {authMode === 'register' && (
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full name"
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300"
            />
          )}
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300"
          />
          <input
            required
            type="password"
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6 characters)"
            className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300"
          />
          {authMode === 'register' && (
            <div>
              <label htmlFor="role-select" className="block text-xs font-medium text-slate-600 mb-1">
                Healthcare Ecosystem Role
              </label>
              <select
                id="role-select"
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900"
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
          )}
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium min-h-[44px]"
          >
            {authMode === 'register' ? 'Create Account & Grant Care Consent' : 'Sign In'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Session Header */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">
            Active Role: {user.roles.join(', ')} · {user.email}
          </div>
          <h1 className="text-xl font-bold text-slate-900">{user.fullName}</h1>
        </div>
        <button
          type="button"
          onClick={logout}
          className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium"
        >
          Sign Out
        </button>
      </section>

      {/* DPDP Consent Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h2 className="text-base font-bold text-slate-900">
          DPDP Act 2023 Consent Controls
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {['core_platform_care', 'family_caregiver_access', 'abdm_fhir_sharing'].map(
            (purpose) => {
              const rec = consents.find((c) => c.purpose === purpose);
              const active = Boolean(rec?.granted);
              return (
                <div key={purpose} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-slate-900">{purpose.replace(/_/g, ' ')}</div>
                    <div className="text-[11px] text-slate-500">
                      {active ? 'Granted' : 'Not granted / revoked'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleConsent(purpose, !active)}
                    className={`px-3 py-1.5 rounded text-xs font-medium ${
                      active
                        ? 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                        : 'bg-teal-700 text-white hover:bg-teal-800'
                    }`}
                  >
                    {active ? 'Revoke' : 'Grant'}
                  </button>
                </div>
              );
            }
          )}
        </div>
      </section>

      {/* Onboarding & Role Operations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {(user.roles.includes('hospital_admin') || isAdmin) && (
          <form onSubmit={submitHospital} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Onboard Hospital (Verification Gate)</h2>
            {hospMsg && <p className="text-xs text-teal-800">{hospMsg}</p>}
            <input required value={hospName} onChange={(e) => setHospName(e.target.value)} placeholder="Hospital name" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300" />
            <input required value={hospReg} onChange={(e) => setHospReg(e.target.value)} placeholder="Official registration number" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300" />
            <input required value={hospAddr} onChange={(e) => setHospAddr(e.target.value)} placeholder="Street address" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300" />
            <div className="grid grid-cols-2 gap-2">
              <input required value={hospCity} onChange={(e) => setHospCity(e.target.value)} placeholder="City" className="px-3 py-2 text-sm rounded-lg border border-slate-300" />
              <input required value={hospPhone} onChange={(e) => setHospPhone(e.target.value)} placeholder="Phone" className="px-3 py-2 text-sm rounded-lg border border-slate-300" />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium">
              Submit for Verification
            </button>
          </form>
        )}

        {(isDoctor || isAdmin) && (
          <form onSubmit={submitDoctor} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Onboard Doctor Profile</h2>
            {docMsg && <p className="text-xs text-teal-800">{docMsg}</p>}
            <input required value={docName} onChange={(e) => setDocName(e.target.value)} placeholder="Doctor full name" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300" />
            <input required value={docReg} onChange={(e) => setDocReg(e.target.value)} placeholder="State Medical Council Reg. No." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300" />
            <div className="grid grid-cols-2 gap-2">
              <input required value={docSpec} onChange={(e) => setDocSpec(e.target.value)} placeholder="Specialty" className="px-3 py-2 text-sm rounded-lg border border-slate-300" />
              <input type="number" min={0} value={docExp} onChange={(e) => setDocExp(Number(e.target.value))} placeholder="Years exp." className="px-3 py-2 text-sm rounded-lg border border-slate-300 tabular-nums" />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium">
              Submit Doctor Profile
            </button>
          </form>
        )}

        {isHospitalStaff && (
          <form onSubmit={updateBeds} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Report Live Bed Availability</h2>
            {bedMsg && <p className="text-xs text-teal-800">{bedMsg}</p>}
            <input required value={bedHospitalId} onChange={(e) => setBedHospitalId(e.target.value)} placeholder="Hospital ID" className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300" />
            <div className="grid grid-cols-3 gap-2">
              <select value={bedType} onChange={(e) => setBedType(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white">
                <option value="general">General</option>
                <option value="icu">ICU</option>
                <option value="nicu">NICU</option>
                <option value="maternity">Maternity</option>
                <option value="emergency">Emergency</option>
              </select>
              <input type="number" min={0} value={availableBeds} onChange={(e) => setAvailableBeds(Number(e.target.value))} placeholder="Available" className="px-3 py-2 text-xs rounded-lg border border-slate-300 tabular-nums" />
              <input type="number" min={0} value={totalBeds} onChange={(e) => setTotalBeds(Number(e.target.value))} placeholder="Total" className="px-3 py-2 text-xs rounded-lg border border-slate-300 tabular-nums" />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium">
              Publish Timestamped Bed Count
            </button>
          </form>
        )}

        {isDoctor && (
          <form onSubmit={issuePrescription} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Doctor Copilot — Issue Approved Prescription</h2>
            <p className="text-xs text-slate-500">Locked strictly to Platform-Admin-verified doctors.</p>
            {rxMsg && <p className="text-xs text-teal-800">{rxMsg}</p>}
            <input required type="email" value={rxPatientEmail} onChange={(e) => setRxPatientEmail(e.target.value)} placeholder="Patient email" className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300" />
            <div className="grid grid-cols-2 gap-2">
              <input required value={rxMedName} onChange={(e) => setRxMedName(e.target.value)} placeholder="Medicine name" className="px-3 py-2 text-xs rounded-lg border border-slate-300" />
              <input required value={rxDosage} onChange={(e) => setRxDosage(e.target.value)} placeholder="Dosage (e.g., 500mg)" className="px-3 py-2 text-xs rounded-lg border border-slate-300" />
            </div>
            <input value={rxSchedule} onChange={(e) => setRxSchedule(e.target.value)} placeholder="Schedule" className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300" />
            <button type="submit" className="px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium">
              Sign & Issue Prescription
            </button>
          </form>
        )}
      </div>

      {/* Admissions Tracker */}
      {isHospitalStaff && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Admission-to-Discharge Tracker</h2>
          <form onSubmit={createAdmission} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input required value={admPatient} onChange={(e) => setAdmPatient(e.target.value)} placeholder="Patient name" className="px-3 py-2 text-xs rounded-lg border border-slate-300" />
            <input required value={admWard} onChange={(e) => setAdmWard(e.target.value)} placeholder="Ward" className="px-3 py-2 text-xs rounded-lg border border-slate-300" />
            <input required value={admBed} onChange={(e) => setAdmBed(e.target.value)} placeholder="Bed" className="px-3 py-2 text-xs rounded-lg border border-slate-300" />
            <button type="submit" className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium">
              Admit Patient
            </button>
          </form>
          {admissions.length > 0 && (
            <div className="divide-y divide-slate-100">
              {admissions.map((a) => (
                <div key={a.id} className="py-2 flex items-center justify-between text-xs">
                  <span>
                    {a.patientName} · {a.ward} / {a.bedLabel} · Status: {a.status}
                  </span>
                  {a.status !== 'discharged' && (
                    <button
                      type="button"
                      onClick={() => void dischargePatient(a.id)}
                      className="text-teal-700 font-medium hover:underline"
                    >
                      Mark Discharged
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Signed Prescriptions List */}
      {myPrescriptions.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <h2 className="text-base font-bold text-slate-900">Doctor-Approved Prescriptions</h2>
          {myPrescriptions.map((p) => (
            <div key={p.id} className="p-3 rounded-lg border border-slate-200 text-xs space-y-1">
              <div className="font-semibold text-slate-900">
                Approved by Dr. {p.approvedByDoctorName} ·{' '}
                {new Date(p.doctorApprovedAt).toLocaleString()}
              </div>
              {p.medicines.map((m: any, i: number) => (
                <div key={i} className="text-slate-600">
                  {m.name} — {m.dosage} ({m.schedule})
                </div>
              ))}
            </div>
          ))}
        </section>
      )}

      {/* Platform Admin Verification Queue & Immutable Audit Logs */}
      {isAdmin && adminQueue && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <h2 className="text-base font-bold text-slate-900">
            Platform Admin Verification Queue
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-600">Hospitals</h3>
              {adminQueue.hospitals.length === 0 ? (
                <p className="text-xs text-slate-500">No hospitals submitted.</p>
              ) : (
                adminQueue.hospitals.map((h) => (
                  <div key={h.id} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">{h.name}</div>
                      <div className="text-slate-500 font-mono">{h.id}</div>
                      <div className="text-slate-500">Status: {h.verificationStatus}</div>
                    </div>
                    {h.verificationStatus === 'pending' && (
                      <button
                        type="button"
                        onClick={() => void verifyEntity('hospitals', h.id)}
                        className="px-3 py-1.5 rounded bg-teal-700 text-white font-medium"
                      >
                        Verify
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-600">Doctors</h3>
              {adminQueue.doctors.length === 0 ? (
                <p className="text-xs text-slate-500">No doctors submitted.</p>
              ) : (
                adminQueue.doctors.map((d) => (
                  <div key={d.id} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">{d.fullName}</div>
                      <div className="text-slate-500">
                        {d.specialty} · {d.verificationStatus}
                      </div>
                    </div>
                    {d.verificationStatus === 'pending' && (
                      <button
                        type="button"
                        onClick={() => void verifyEntity('doctors', d.id)}
                        className="px-3 py-1.5 rounded bg-teal-700 text-white font-medium"
                      >
                        Verify
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-2">
            <h3 className="text-xs font-semibold text-slate-600">
              Recent Audit Log Entries (DPDP Compliance)
            </h3>
            <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 text-xs font-mono tabular-nums">
              {adminQueue.auditLogs.slice(0, 15).map((log) => (
                <div key={log.id} className="py-1.5 flex items-center justify-between gap-3">
                  <span className="text-slate-800">{log.action}</span>
                  <span className="text-slate-500">
                    {log.actorRole} · {new Date(log.createdAt).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
