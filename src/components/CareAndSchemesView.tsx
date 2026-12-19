import React, { useEffect, useState } from 'react';
import { ExternalLink, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface Camp {
  id: string;
  title: string;
  campType: string;
  organizerName: string;
  location: string;
  startsAt: string;
  totalSlots: number;
  availableSlots: number;
  freeMedicines: boolean;
}

interface Scheme {
  code: string;
  name: string;
  coverage: string;
  officialUrl: string;
}

export const CareAndSchemesView: React.FC = () => {
  const { token, user, announce } = useApp();
  const [camps, setCamps] = useState<Camp[]>([]);
  const [campMsg, setCampMsg] = useState<string | null>(null);
  const [campErr, setCampErr] = useState<string | null>(null);

  // Publish camp form
  const [campTitle, setCampTitle] = useState('');
  const [campType, setCampType] = useState('General Health Checkup');
  const [campLocation, setCampLocation] = useState('');
  const [campDate, setCampDate] = useState('2026-12-28T09:00');
  const [campSlots, setCampSlots] = useState(50);

  // Govt Schemes Pre-screener
  const [stateName, setStateName] = useState('Maharashtra');
  const [pregnant, setPregnant] = useState(false);
  const [lowIncome, setLowIncome] = useState(true);
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [schemeDisclaimer, setSchemeDisclaimer] = useState('');

  // Maternal & Personal Health Twin
  const [twin, setTwin] = useState<{
    pregnancies: any[];
    vaccinations: any[];
    measurements: any[];
    appointmentsCount: number;
    prescriptionsCount: number;
  } | null>(null);
  const [gestWeeks, setGestWeeks] = useState(20);
  const [nextAnc, setNextAnc] = useState('2027-01-09');
  const [babyName, setBabyName] = useState('');
  const [vaccineName, setVaccineName] = useState('BCG');
  const [vaccineDate, setVaccineDate] = useState('2027-01-15');
  const [bpSys, setBpSys] = useState('');
  const [bpDia, setBpDia] = useState('');
  const [glucose, setGlucose] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [twinMsg, setTwinMsg] = useState<string | null>(null);

  const canPublishCamp = user?.roles.some((r) =>
    ['hospital_admin', 'camp_organizer', 'platform_admin'].includes(r)
  );

  const loadCamps = () => {
    fetch('/api/camps')
      .then((r) => (r.ok ? r.json() : { camps: [] }))
      .then((d) => setCamps(d.camps ?? []))
      .catch(() => setCamps([]));
  };

  const loadTwin = () => {
    if (!token) return;
    fetch('/api/health-twin/me', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setTwin(d))
      .catch(() => setTwin(null));
  };

  const checkSchemes = () => {
    fetch(
      `/api/schemes/check?state=${encodeURIComponent(stateName)}&pregnant=${pregnant}&lowIncome=${lowIncome}`
    )
      .then((r) => r.json())
      .then((d) => {
        setSchemes(d.schemes ?? []);
        setSchemeDisclaimer(d.disclaimer ?? '');
      })
      .catch(() => setSchemes([]));
  };

  useEffect(() => {
    loadCamps();
    checkSchemes();
    loadTwin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handlePublishCamp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return setCampErr('Sign in from Portals as a Camp Organizer, Hospital Admin, or Platform Admin.');
    setCampErr(null);
    setCampMsg(null);
    const res = await fetch('/api/camps', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: campTitle,
        campType,
        location: campLocation,
        startsAt: campDate,
        totalSlots: campSlots,
        freeMedicines: true,
      }),
    });
    const data = await res.json();
    if (!res.ok) return setCampErr(data.error || 'Failed to publish camp.');
    setCampTitle('');
    setCampLocation('');
    setCampMsg('Health camp published.');
    loadCamps();
  };

  const handleRegisterCamp = async (campId: string) => {
    if (!token) {
      setCampErr('Please sign in under Portals first to register for a camp.');
      return;
    }
    setCampErr(null);
    setCampMsg(null);
    const res = await fetch(`/api/camps/${campId}/register`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) return setCampErr(data.error || 'Registration failed.');
    setCampMsg('Registered successfully for this health camp.');
    announce('Camp registration confirmed.');
    loadCamps();
  };

  const handleLogVitals = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return setTwinMsg('Sign in from Portals to save health measurements.');
    const res = await fetch('/api/health-twin/measurements', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        bpSystolic: bpSys || null,
        bpDiastolic: bpDia || null,
        glucoseMgdl: glucose || null,
        weightKg: weightKg || null,
      }),
    });
    if (res.ok) {
      setBpSys('');
      setBpDia('');
      setGlucose('');
      setWeightKg('');
      setTwinMsg('Measurement saved to your Health Twin.');
      loadTwin();
    }
  };

  const handleAddPregnancy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return setTwinMsg('Sign in from Portals first.');
    const res = await fetch('/api/maternal/pregnancy', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ gestationWeeks: gestWeeks, nextAncDate: nextAnc }),
    });
    if (res.ok) {
      setTwinMsg('Pregnancy profile saved.');
      loadTwin();
    }
  };

  const handleAddVaccine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return setTwinMsg('Sign in from Portals first.');
    const res = await fetch('/api/maternal/vaccinations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ babyName, vaccineName, dueDate: vaccineDate }),
    });
    if (res.ok) {
      setBabyName('');
      setTwinMsg('Newborn vaccination reminder added.');
      loadTwin();
    }
  };

  const toggleVaccine = async (id: string, completed: boolean) => {
    if (!token) return;
    await fetch(`/api/maternal/vaccinations/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ completed }),
    });
    loadTwin();
  };

  return (
    <div className="space-y-10">
      {/* Community Health Camps */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[260px]">
          <img
            src="/src/assets/images/jeevancare_health_camp_1797676791639.jpg"
            alt="Community health checkup camp in India"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-bold text-slate-900">Community Health Camps</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {camps.length} published
            </span>
          </div>

          {campErr && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-900 text-xs">
              {campErr}
            </div>
          )}
          {campMsg && (
            <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-teal-900 text-xs">
              {campMsg}
            </div>
          )}

          {camps.length === 0 ? (
            <p className="text-sm text-slate-600 py-2">
              No health camps have been published yet. Sign in under Portals as a Hospital Admin, Camp Organizer, or Platform Admin to publish a real free camp.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {camps.map((c) => (
                <div key={c.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500">
                      {c.campType} · {c.location} · {new Date(c.startsAt).toLocaleDateString()}
                    </div>
                    <div className="text-sm font-semibold text-slate-900">{c.title}</div>
                    <div className="text-xs text-slate-600 tabular-nums">
                      {c.availableSlots} / {c.totalSlots} slots open
                      {c.freeMedicines ? ' · Free medicines' : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRegisterCamp(c.id)}
                    disabled={c.availableSlots <= 0}
                    className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 text-white text-xs font-medium min-h-[38px]"
                  >
                    {c.availableSlots > 0 ? 'Register' : 'Full'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {canPublishCamp && (
            <form onSubmit={handlePublishCamp} className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                value={campTitle}
                onChange={(e) => setCampTitle(e.target.value)}
                placeholder="Camp title (e.g., Free Eye Screening)"
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900"
              />
              <input
                required
                value={campType}
                onChange={(e) => setCampType(e.target.value)}
                placeholder="Type (Eye, Dental, Cardiac)"
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900"
              />
              <input
                required
                value={campLocation}
                onChange={(e) => setCampLocation(e.target.value)}
                placeholder="Venue & city"
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900"
              />
              <div className="flex gap-2">
                <input
                  type="datetime-local"
                  value={campDate}
                  onChange={(e) => setCampDate(e.target.value)}
                  className="flex-1 px-2 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900"
                />
                <input
                  type="number"
                  min={1}
                  value={campSlots}
                  onChange={(e) => setCampSlots(Number(e.target.value))}
                  className="w-20 px-2 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="sm:col-span-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium"
              >
                Publish Health Camp
              </button>
            </form>
          )}
        </div>
      </section>

      {/* Government Health Schemes Pre-screener */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-slate-900">
              Government Health Schemes Pre-screener
            </h2>
            <p className="text-sm text-slate-600">{schemeDisclaimer}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <select
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900"
            >
              <option value="Maharashtra">Maharashtra</option>
              <option value="Gujarat">Gujarat</option>
              <option value="Karnataka">Karnataka</option>
              <option value="Tamil Nadu">Tamil Nadu</option>
              <option value="Delhi">Delhi</option>
            </select>
            <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={pregnant}
                onChange={(e) => setPregnant(e.target.checked)}
              />
              Maternal / Pregnant
            </label>
            <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={lowIncome}
                onChange={(e) => setLowIncome(e.target.checked)}
              />
              Ration card / PM-JAY priority
            </label>
            <button
              type="button"
              onClick={checkSchemes}
              className="px-4 py-2 rounded-lg bg-teal-700 text-white font-medium"
            >
              Check Schemes
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {schemes.map((s) => (
            <div key={s.code} className="p-4 rounded-lg border border-slate-200 space-y-1.5">
              <div className="text-xs font-mono font-semibold text-teal-700">{s.code}</div>
              <h3 className="text-sm font-semibold text-slate-900">{s.name}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{s.coverage}</p>
              <a
                href={s.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline pt-1"
              >
                Official portal
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* Maternal, Newborn & Personal Health Twin */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[280px]">
          <img
            src="/src/assets/images/jeevancare_maternal_care_1797676790490.jpg"
            alt="Calm maternal and pediatric consultation room in India"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Maternal, Newborn & Personal Health Twin
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {user
                ? `Signed in as ${user.fullName} · ${twin?.appointmentsCount ?? 0} appointments · ${twin?.prescriptionsCount ?? 0} verified prescriptions`
                : 'Sign in under Portals to save pregnancy, vaccination, and monthly vital records.'}
            </p>
          </div>

          {twinMsg && (
            <div className="p-2.5 rounded-lg bg-teal-50 border border-teal-200 text-teal-900 text-xs">
              {twinMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Pregnancy profile */}
            <form onSubmit={handleAddPregnancy} className="space-y-2.5">
              <h3 className="text-sm font-semibold text-slate-900">Antenatal Check-up</h3>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  max={42}
                  value={gestWeeks}
                  onChange={(e) => setGestWeeks(Number(e.target.value))}
                  aria-label="Gestation weeks"
                  className="w-24 px-3 py-2 text-xs rounded-lg border border-slate-300 tabular-nums"
                />
                <input
                  type="date"
                  value={nextAnc}
                  onChange={(e) => setNextAnc(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium"
              >
                Save Pregnancy Profile
              </button>
              {twin?.pregnancies?.map((p) => (
                <div key={p.id} className="text-xs text-slate-600 tabular-nums">
                  Week {p.gestationWeeks} · Next ANC: {p.nextAncDate || 'Not set'}
                </div>
              ))}
            </form>

            {/* Newborn Vaccinations */}
            <form onSubmit={handleAddVaccine} className="space-y-2.5">
              <h3 className="text-sm font-semibold text-slate-900">Newborn Vaccination</h3>
              <input
                value={babyName}
                onChange={(e) => setBabyName(e.target.value)}
                required
                placeholder="Baby name"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
              />
              <div className="flex gap-2">
                <input
                  value={vaccineName}
                  onChange={(e) => setVaccineName(e.target.value)}
                  required
                  placeholder="Vaccine"
                  className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300"
                />
                <input
                  type="date"
                  value={vaccineDate}
                  onChange={(e) => setVaccineDate(e.target.value)}
                  className="px-2 py-2 text-xs rounded-lg border border-slate-300"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium"
              >
                Add Reminder
              </button>
              <div className="space-y-1">
                {twin?.vaccinations?.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => void toggleVaccine(v.id, !v.completed)}
                    className="w-full flex items-center justify-between text-xs text-left py-1 text-slate-700 hover:text-slate-900"
                  >
                    <span className={v.completed ? 'line-through text-slate-400' : ''}>
                      {v.babyName} · {v.vaccineName} ({v.dueDate})
                    </span>
                    <CheckCircle2
                      className={`w-4 h-4 ${v.completed ? 'text-teal-600' : 'text-slate-300'}`}
                    />
                  </button>
                ))}
              </div>
            </form>
          </div>

          {/* Monthly Vitals */}
          <form onSubmit={handleLogVitals} className="pt-4 border-t border-slate-200 space-y-2.5">
            <h3 className="text-sm font-semibold text-slate-900">Log Monthly Vitals</h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <input
                type="number"
                value={bpSys}
                onChange={(e) => setBpSys(e.target.value)}
                placeholder="BP Sys"
                className="px-3 py-2 text-xs rounded-lg border border-slate-300 tabular-nums"
              />
              <input
                type="number"
                value={bpDia}
                onChange={(e) => setBpDia(e.target.value)}
                placeholder="BP Dia"
                className="px-3 py-2 text-xs rounded-lg border border-slate-300 tabular-nums"
              />
              <input
                type="number"
                value={glucose}
                onChange={(e) => setGlucose(e.target.value)}
                placeholder="Glucose mg/dL"
                className="px-3 py-2 text-xs rounded-lg border border-slate-300 tabular-nums"
              />
              <input
                type="number"
                step="0.1"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                placeholder="Weight kg"
                className="px-3 py-2 text-xs rounded-lg border border-slate-300 tabular-nums"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium"
              >
                Save Log
              </button>
            </div>
            {twin?.measurements && twin.measurements.length > 0 && (
              <div className="overflow-x-auto pt-2">
                <table className="w-full text-xs text-left">
                  <thead className="text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-1.5 pr-3">Date</th>
                      <th className="py-1.5 pr-3 text-right">BP</th>
                      <th className="py-1.5 pr-3 text-right">Glucose</th>
                      <th className="py-1.5 text-right">Weight</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {twin.measurements.slice(0, 5).map((m) => (
                      <tr key={m.id}>
                        <td className="py-1.5 pr-3">{new Date(m.recordedAt).toLocaleDateString()}</td>
                        <td className="py-1.5 pr-3 text-right">
                          {m.bpSystolic && m.bpDiastolic ? `${m.bpSystolic}/${m.bpDiastolic}` : '—'}
                        </td>
                        <td className="py-1.5 pr-3 text-right">
                          {m.glucoseMgdl ? `${m.glucoseMgdl} mg/dL` : '—'}
                        </td>
                        <td className="py-1.5 text-right">
                          {m.weightKg ? `${m.weightKg} kg` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </form>
        </div>
      </section>
    </div>
  );
};
