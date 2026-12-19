import React, { useEffect, useState } from 'react';
import { PhoneCall, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { VerifiedHospital } from '../types';

interface BloodStockRow {
  id: string;
  bloodBankName: string;
  city: string;
  contactPhone: string;
  bloodGroup: string;
  unitsAvailable: number;
  updatedAt: string;
}

interface EmergencyViewProps {
  focusHospitalId?: string | null;
}

export const EmergencyView: React.FC<EmergencyViewProps> = ({ focusHospitalId }) => {
  const { token, user, userCoords, announce } = useApp();

  // Honest Bed Availability Lookup
  const [hospitals, setHospitals] = useState<VerifiedHospital[]>([]);
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>(focusHospitalId || '');
  const [bedStatus, setBedStatus] = useState<any>(null);

  // Blood Bank
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [bloodResults, setBloodResults] = useState<BloodStockRow[]>([]);
  const [bloodDisclaimer, setBloodDisclaimer] = useState('');
  const [bbName, setBbName] = useState('');
  const [bbCity, setBbCity] = useState('');
  const [bbPhone, setBbPhone] = useState('');
  const [bbUnits, setBbUnits] = useState(4);
  const [bbMsg, setBbMsg] = useState<string | null>(null);

  // Ambulance Coordination
  const [pickupAddress, setPickupAddress] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [ambRequests, setAmbRequests] = useState<any[]>([]);
  const [ambMsg, setAmbMsg] = useState<string | null>(null);
  const [ambErr, setAmbErr] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/hospitals/discover')
      .then((r) => (r.ok ? r.json() : { hospitals: [] }))
      .then((d) => {
        const list = d.hospitals ?? [];
        setHospitals(list);
        if (!selectedHospitalId && focusHospitalId) {
          setSelectedHospitalId(focusHospitalId);
        } else if (!selectedHospitalId && list[0]?.id) {
          setSelectedHospitalId(list[0].id);
        }
      })
      .catch(() => setHospitals([]));
  }, [focusHospitalId, selectedHospitalId]);

  useEffect(() => {
    if (!selectedHospitalId) {
      setBedStatus(null);
      return;
    }
    fetch(`/api/hospitals/${selectedHospitalId}/beds`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setBedStatus(d))
      .catch(() => setBedStatus(null));
  }, [selectedHospitalId]);

  const searchBlood = () => {
    fetch(`/api/blood-banks/search?bloodGroup=${encodeURIComponent(bloodGroup)}`)
      .then((r) => r.json())
      .then((d) => {
        setBloodResults(d.results ?? []);
        setBloodDisclaimer(d.disclaimer ?? '');
      })
      .catch(() => setBloodResults([]));
  };

  const loadAmbRequests = () => {
    if (!token) return;
    fetch('/api/ambulance/requests', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : { requests: [] }))
      .then((d) => setAmbRequests(d.requests ?? []))
      .catch(() => setAmbRequests([]));
  };

  useEffect(() => {
    searchBlood();
    loadAmbRequests();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleAmbulanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setAmbErr('Please sign in under Portals to log an ambulance follow-up request.');
      return;
    }
    setAmbErr(null);
    setAmbMsg(null);
    const res = await fetch('/api/ambulance/request', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        pickupAddress,
        contactPhone,
        notes,
        latitude: userCoords?.lat ?? null,
        longitude: userCoords?.lng ?? null,
      }),
    });
    const data = await res.json();
    if (!res.ok) return setAmbErr(data.error || 'Could not log request.');
    setPickupAddress('');
    setNotes('');
    setAmbMsg(data.notice);
    announce('Request logged. For immediate emergency dispatch, dial 112 directly.');
    loadAmbRequests();
  };

  const handleAddBloodBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return setBbMsg('Sign in as Blood Bank Admin or Platform Admin under Portals.');
    const res = await fetch('/api/blood-banks', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: bbName,
        city: bbCity,
        contactPhone: bbPhone,
        bloodGroup,
        unitsAvailable: bbUnits,
      }),
    });
    const data = await res.json();
    if (!res.ok) return setBbMsg(data.error || 'Unable to update blood bank stock.');
    setBbName('');
    setBbCity('');
    setBbPhone('');
    setBbMsg('Blood bank inventory saved.');
    searchBlood();
  };

  const canManageBlood = user?.roles.some((r) =>
    ['blood_bank_admin', 'platform_admin'].includes(r)
  );

  return (
    <div className="space-y-8">
      {/* Primary 112 Guidance */}
      <section className="bg-red-700 text-white rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 font-bold text-lg">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>For life-threatening emergencies in India, call 112 immediately</span>
          </div>
          <p className="text-sm text-red-100 leading-relaxed">
            JeevanCare AI and Google Maps listings do not replace official emergency dispatch. Always call 112 or 108 directly for ambulance dispatch and confirm hospital readiness by phone before transit.
          </p>
        </div>
        <a
          href="tel:112"
          data-emergency="true"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-white text-red-800 font-bold text-base hover:bg-red-50 transition-colors whitespace-nowrap min-h-[48px]"
        >
          <PhoneCall className="w-5 h-5" />
          Dial 112
        </a>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Honest Bed Telemetry */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Hospital Bed Availability</h2>
            <p className="text-xs text-slate-500">
              Timestamped reports only · Stale after 120 minutes · Zero fabricated counts
            </p>
          </div>

          {hospitals.length === 0 ? (
            <p className="text-sm text-slate-600">
              No JeevanCare-verified hospitals have registered yet. Onboard and verify a hospital in Portals to view and report bed counts, or call hospitals listed on the Live Google Map.
            </p>
          ) : (
            <>
              <select
                value={selectedHospitalId}
                onChange={(e) => setSelectedHospitalId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900"
              >
                {hospitals.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.city})
                  </option>
                ))}
              </select>

              {bedStatus && (
                <div className="space-y-3">
                  {bedStatus.availabilityStatus === 'live_data_unavailable' ? (
                    <div className="p-4 rounded-lg border border-amber-300 bg-amber-50 text-xs text-amber-950 space-y-1.5">
                      <div className="font-semibold">Live bed telemetry unavailable</div>
                      <p>{bedStatus.disclaimer}</p>
                      <a
                        href={`tel:${bedStatus.manualContactPhone}`}
                        className="inline-block font-semibold text-teal-800 underline"
                      >
                        Call hospital: {bedStatus.manualContactPhone}
                      </a>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {bedStatus.beds.map((b: any) => (
                        <div key={b.bedType} className="py-2.5 flex items-center justify-between text-sm tabular-nums">
                          <div>
                            <div className="font-medium text-slate-900 capitalize">{b.bedType}</div>
                            <div className="text-xs text-slate-500">
                              Updated {new Date(b.lastUpdated).toLocaleTimeString()}
                              {b.isStale ? ' · Stale — call to verify' : ''}
                            </div>
                          </div>
                          <div className="text-right font-mono font-semibold text-slate-900">
                            {b.isStale ? 'Call' : `${b.availableBeds} / ${b.totalBeds}`}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </section>

        {/* Ambulance Coordination Log */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Ambulance Coordination Request</h2>
            <p className="text-xs text-slate-500">
              For participating operator follow-up only (not an emergency dispatch replacement)
            </p>
          </div>

          {ambErr && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-900 text-xs">
              {ambErr}
            </div>
          )}
          {ambMsg && (
            <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-teal-900 text-xs">
              {ambMsg}
            </div>
          )}

          <form onSubmit={handleAmbulanceSubmit} className="space-y-3">
            <input
              required
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              placeholder="Pickup landmark & street address"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <input
              required
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="Callback phone number"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes (wheelchair, oxygen, floor)"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium"
            >
              Log Coordination Request
            </button>
          </form>

          {ambRequests.length > 0 && (
            <div className="pt-3 border-t border-slate-200 divide-y divide-slate-100">
              {ambRequests.slice(0, 4).map((r) => (
                <div key={r.id} className="py-2 text-xs flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-slate-900">{r.pickupAddress}</div>
                    <div className="text-slate-500">{r.contactPhone}</div>
                  </div>
                  <span className="font-mono text-slate-700">{r.status}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Verified Blood Bank Network */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Verified Blood Bank Stock</h2>
            <p className="text-xs text-slate-500">{bloodDisclaimer}</p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900"
            >
              {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={searchBlood}
              className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium"
            >
              Search Stock
            </button>
          </div>
        </div>

        {bloodResults.length === 0 ? (
          <p className="text-sm text-slate-600">
            No verified blood stock is currently reported for {bloodGroup}. Call 112 or nearby hospitals directly.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {bloodResults.map((b) => (
              <div key={b.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                  <div className="font-semibold text-slate-900">{b.bloodBankName}</div>
                  <div className="text-xs text-slate-500">
                    {b.city} · Updated {new Date(b.updatedAt).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-4 tabular-nums">
                  <span className="font-mono font-semibold text-red-700">
                    {b.bloodGroup}: {b.unitsAvailable} units
                  </span>
                  <a href={`tel:${b.contactPhone}`} className="text-teal-700 font-medium hover:underline">
                    {b.contactPhone}
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}

        {bbMsg && <p className="text-xs text-teal-800">{bbMsg}</p>}
        {canManageBlood && (
          <form onSubmit={handleAddBloodBank} className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input required value={bbName} onChange={(e) => setBbName(e.target.value)} placeholder="Blood bank name" className="px-3 py-2 text-xs rounded-lg border border-slate-300" />
            <input required value={bbCity} onChange={(e) => setBbCity(e.target.value)} placeholder="City" className="px-3 py-2 text-xs rounded-lg border border-slate-300" />
            <input required value={bbPhone} onChange={(e) => setBbPhone(e.target.value)} placeholder="Phone" className="px-3 py-2 text-xs rounded-lg border border-slate-300" />
            <input type="number" min={0} value={bbUnits} onChange={(e) => setBbUnits(Number(e.target.value))} placeholder="Units" className="px-3 py-2 text-xs rounded-lg border border-slate-300 tabular-nums" />
            <button type="submit" className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium">
              Post {bloodGroup} Stock
            </button>
          </form>
        )}
      </section>
    </div>
  );
};
