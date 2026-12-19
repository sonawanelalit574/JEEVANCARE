import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  ExternalLink,
  LocateFixed,
  Navigation,
  Phone,
  Search,
  Star,
  AlertCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { GooglePlaceResult, VerifiedHospital, getUiCopy } from '../types';

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const DEFAULT_CENTER = { lat: 18.5204, lng: 73.8567 }; // Pune default viewport when GPS not yet shared

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Number((2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

interface PlaceMarkerProps {
  place: GooglePlaceResult;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onClose: () => void;
}

const PlaceMarker: React.FC<PlaceMarkerProps> = ({
  place,
  isSelected,
  onSelect,
  onClose,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: place.lat, lng: place.lng }}
        title={place.name}
        onClick={() => onSelect(place.id)}
      >
        <Pin
          background={isSelected ? '#B91C1C' : '#0F766E'}
          borderColor={isSelected ? '#7F1D1D' : '#115E59'}
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.2 : 1.0}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={280} onCloseClick={onClose}>
          <div className="p-1 text-slate-900 space-y-1.5">
            <div className="font-semibold text-sm leading-snug">{place.name}</div>
            <p className="text-xs text-slate-600 leading-relaxed">{place.address}</p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 tabular-nums">
              {place.distanceKm !== null && <span>{place.distanceKm} km</span>}
              {place.rating !== undefined && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {place.rating.toFixed(1)} ({place.userRatingCount ?? 0})
                  </span>
                </>
              )}
              {place.openNow !== null && place.openNow !== undefined && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{place.openNow ? 'Open now' : 'Closed now'}</span>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {place.phone && (
                <a
                  href={`tel:${place.phone}`}
                  className="text-xs font-medium text-teal-700 hover:underline inline-flex items-center gap-1"
                >
                  <Phone className="w-3 h-3" />
                  {place.phone}
                </a>
              )}
              {place.googleMapsUri && (
                <a
                  href={place.googleMapsUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-medium text-blue-700 hover:underline inline-flex items-center gap-1"
                >
                  <Navigation className="w-3 h-3" />
                  Directions
                </a>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface VerifiedMarkerProps {
  hospital: VerifiedHospital;
  onSelect: () => void;
  isSelected: boolean;
  onClose: () => void;
}

const VerifiedHospitalMarker: React.FC<VerifiedMarkerProps> = ({
  hospital,
  onSelect,
  isSelected,
  onClose,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: hospital.latitude, lng: hospital.longitude }}
        title={`Verified: ${hospital.name}`}
        onClick={onSelect}
      >
        <Pin background="#1D4ED8" borderColor="#1E3A8A" glyphColor="#FFFFFF" scale={1.15} />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={onClose}>
          <div className="p-1 text-slate-900 space-y-1">
            <div className="text-[11px] font-semibold text-blue-700">
              JeevanCare Verified
            </div>
            <div className="font-semibold text-sm">{hospital.name}</div>
            <div className="text-xs text-slate-600">{hospital.address}</div>
            <a
              href={`tel:${hospital.emergencyPhone || hospital.contactPhone}`}
              className="text-xs font-medium text-teal-700 hover:underline inline-block pt-1"
            >
              Call {hospital.emergencyPhone || hospital.contactPhone}
            </a>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface DiscoveryInnerProps {
  centerLat: number;
  centerLng: number;
  radiusKm: number;
  kind: 'hospital' | 'doctor' | 'pharmacy' | 'dentist' | 'physiotherapist';
  specialty: string;
  searchTrigger: number;
  onResults: (places: GooglePlaceResult[]) => void;
  onError: (msg: string | null) => void;
  onLoading: (loading: boolean) => void;
  places: GooglePlaceResult[];
  verifiedHospitals: VerifiedHospital[];
  selectedPlaceId: string | null;
  onSelectPlace: (id: string | null) => void;
  onPickCityCenter: (lat: number, lng: number, label: string) => void;
  cityQuery: string;
}

const MapSearchController: React.FC<DiscoveryInnerProps> = ({
  centerLat,
  centerLng,
  radiusKm,
  kind,
  specialty,
  searchTrigger,
  onResults,
  onError,
  onLoading,
  places,
  verifiedHospitals,
  selectedPlaceId,
  onSelectPlace,
  onPickCityCenter,
  cityQuery,
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const coreLib = useMapsLibrary('core');

  const lastKeyRef = useRef<string>('');
  const inFlightRef = useRef<string>('');
  const onResultsRef = useRef(onResults);
  const onErrorRef = useRef(onError);
  const onLoadingRef = useRef(onLoading);
  onResultsRef.current = onResults;
  onErrorRef.current = onError;
  onLoadingRef.current = onLoading;

  // Autocomplete city/locality suggestions using modern AutocompleteSuggestion API
  const [citySuggestions, setCitySuggestions] = useState<
    google.maps.places.AutocompleteSuggestion[]
  >([]);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastCityQueryRef = useRef<string>('');

  useEffect(() => {
    if (!placesLib || !cityQuery || cityQuery.trim().length < 2) {
      setCitySuggestions([]);
      return;
    }
    const clean = cityQuery.trim();
    if (clean === lastCityQueryRef.current) return;

    const timer = window.setTimeout(async () => {
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        const { suggestions } =
          await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: clean,
            includedRegionCodes: ['in'],
            sessionToken: sessionTokenRef.current,
          });
        lastCityQueryRef.current = clean;
        setCitySuggestions(suggestions.slice(0, 5));
      } catch {
        setCitySuggestions([]);
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [placesLib, cityQuery]);

  const handleSelectSuggestion = async (
    suggestion: google.maps.places.AutocompleteSuggestion
  ) => {
    try {
      const prediction = suggestion.placePrediction;
      if (!prediction) return;
      const placeObj = prediction.toPlace();
      await placeObj.fetchFields({ fields: ['location', 'displayName'] });
      sessionTokenRef.current = null;
      setCitySuggestions([]);
      if (placeObj.location) {
        onPickCityCenter(
          placeObj.location.lat(),
          placeObj.location.lng(),
          placeObj.displayName || prediction.text.toString()
        );
      }
    } catch {
      onErrorRef.current('Could not load selected location coordinates.');
    }
  };

  // Run Places API (New) Nearby or Text Search
  const requestKey = `${centerLat.toFixed(4)}|${centerLng.toFixed(4)}|${radiusKm}|${kind}|${specialty.trim().toLowerCase()}|${searchTrigger}`;

  useEffect(() => {
    if (!placesLib || !coreLib || !map) return;
    if (lastKeyRef.current === requestKey || inFlightRef.current === requestKey) return;

    let cancelled = false;
    inFlightRef.current = requestKey;
    onLoadingRef.current(true);
    onErrorRef.current(null);

    const run = async () => {
      try {
        const radiusMeters = Math.min(Math.max(radiusKm * 1000, 500), 50000);
        const fields = [
          'id',
          'displayName',
          'formattedAddress',
          'location',
          'nationalPhoneNumber',
          'regularOpeningHours',
          'rating',
          'userRatingCount',
          'googleMapsURI',
          'primaryTypeDisplayName',
        ];

        const center = { lat: centerLat, lng: centerLng };
        const cleanSpecialty = specialty.trim();

        let fetchedPlaces: google.maps.places.Place[] = [];

        if (cleanSpecialty.length > 0) {
          const response = await placesLib.Place.searchByText({
            textQuery: `${cleanSpecialty} ${kind}`,
            fields,
            locationBias: { center, radius: radiusMeters },
            maxResultCount: 15,
            region: 'in',
          });
          fetchedPlaces = response.places ?? [];
        } else {
          const response = await placesLib.Place.searchNearby({
            fields,
            locationRestriction: { center, radius: radiusMeters },
            includedPrimaryTypes: [kind],
            maxResultCount: 15,
            rankPreference: placesLib.SearchNearbyRankPreference.DISTANCE,
          });
          fetchedPlaces = response.places ?? [];
        }

        if (cancelled) return;

        const mapped: GooglePlaceResult[] = fetchedPlaces
          .filter((p) => p.location)
          .map((p) => {
            const lat = p.location!.lat();
            const lng = p.location!.lng();
            const openNowVal =
              typeof (p as any).isOpen === 'function'
                ? undefined
                : (p.regularOpeningHours as any)?.openNow;
            return {
              id: p.id,
              name: p.displayName || 'Unnamed facility',
              address: p.formattedAddress || 'Address not listed',
              lat,
              lng,
              phone: p.nationalPhoneNumber || undefined,
              rating: typeof p.rating === 'number' ? p.rating : undefined,
              userRatingCount:
                typeof p.userRatingCount === 'number' ? p.userRatingCount : undefined,
              openNow: typeof openNowVal === 'boolean' ? openNowVal : null,
              googleMapsUri: p.googleMapsURI || undefined,
              distanceKm: haversineKm(centerLat, centerLng, lat, lng),
              primaryType: p.primaryTypeDisplayName || kind,
            };
          })
          .sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));

        lastKeyRef.current = requestKey;
        inFlightRef.current = '';
        onResultsRef.current(mapped);

        if (mapped.length > 0) {
          const bounds = new coreLib.LatLngBounds();
          bounds.extend(center);
          for (const item of mapped.slice(0, 10)) {
            bounds.extend({ lat: item.lat, lng: item.lng });
          }
          map.fitBounds(bounds, 56);
        } else {
          map.panTo(center);
        }
      } catch (err: any) {
        if (cancelled) return;
        lastKeyRef.current = requestKey;
        inFlightRef.current = '';
        onResultsRef.current([]);
        onErrorRef.current(
          err?.message ||
            'Unable to load nearby Google Places results right now. Please verify your network or API quota.'
        );
      } finally {
        if (!cancelled) onLoadingRef.current(false);
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [placesLib, coreLib, map, requestKey, centerLat, centerLng, radiusKm, kind, specialty]);

  return (
    <>
      {citySuggestions.length > 0 && (
        <div className="absolute top-3 left-3 z-20 w-72 max-w-[calc(100%-1.5rem)] rounded-lg border border-slate-200 bg-white shadow-sm divide-y divide-slate-100">
          {citySuggestions.map((s, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => void handleSelectSuggestion(s)}
              className="w-full text-left px-3 py-2 text-xs text-slate-800 hover:bg-slate-50 transition-colors"
            >
              {s.placePrediction?.text.toString()}
            </button>
          ))}
        </div>
      )}

      {/* User / Active Search Center Marker */}
      <AdvancedMarker position={{ lat: centerLat, lng: centerLng }} title="Search center">
        <div className="w-4 h-4 rounded-full bg-blue-600 border-2 border-white shadow-md" />
      </AdvancedMarker>

      {/* JeevanCare Verified Hospitals */}
      {verifiedHospitals.map((h) => (
        <VerifiedHospitalMarker
          key={`v-${h.id}`}
          hospital={h}
          isSelected={selectedPlaceId === `v-${h.id}`}
          onSelect={() => onSelectPlace(`v-${h.id}`)}
          onClose={() => onSelectPlace(null)}
        />
      ))}

      {/* Live Google Places Markers */}
      {places.map((p) => (
        <PlaceMarker
          key={p.id}
          place={p}
          isSelected={selectedPlaceId === p.id}
          onSelect={(id) => onSelectPlace(id)}
          onClose={() => onSelectPlace(null)}
        />
      ))}
    </>
  );
};

interface LiveGoogleDiscoveryProps {
  onNavigateSaathi: (prompt?: string) => void;
  onBookHospital: (hospitalId: string) => void;
}

export const LiveGoogleDiscovery: React.FC<LiveGoogleDiscoveryProps> = ({
  onNavigateSaathi,
  onBookHospital,
}) => {
  const { language, userCoords, setUserCoords, announce, pendingSearch, setPendingSearch } =
    useApp();
  const copy = getUiCopy(language || 'en');

  const [center, setCenter] = useState<{ lat: number; lng: number }>(
    userCoords || DEFAULT_CENTER
  );
  const [locationLabel, setLocationLabel] = useState<string>(
    userCoords ? 'Your GPS location' : 'Pune (default — tap Use My GPS for live position)'
  );
  const [cityQuery, setCityQuery] = useState('');
  const [kind, setKind] = useState<
    'hospital' | 'doctor' | 'pharmacy' | 'dentist' | 'physiotherapist'
  >('hospital');
  const [specialty, setSpecialty] = useState('');
  const [radiusKm, setRadiusKm] = useState<number>(10);
  const [searchTrigger, setSearchTrigger] = useState(0);

  const [googlePlaces, setGooglePlaces] = useState<GooglePlaceResult[]>([]);
  const [verifiedHospitals, setVerifiedHospitals] = useState<VerifiedHospital[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [sourceFilter, setSourceFilter] = useState<'all' | 'google' | 'verified'>('all');

  // Consume search intent handed off from AI Saathi
  useEffect(() => {
    if (!pendingSearch) return;
    setKind(pendingSearch.kind);
    setSpecialty(pendingSearch.specialty);
    setSearchTrigger((n) => n + 1);
    setPendingSearch(null);
  }, [pendingSearch, setPendingSearch]);

  // Load JeevanCare Verified Registry hospitals
  useEffect(() => {
    let cancelled = false;
    fetch(
      `/api/hospitals/discover?lat=${center.lat}&lng=${center.lng}&radiusKm=${Math.max(radiusKm, 50)}`
    )
      .then((res) => (res.ok ? res.json() : { hospitals: [] }))
      .then((data) => {
        if (!cancelled) setVerifiedHospitals(data.hospitals ?? []);
      })
      .catch(() => {
        if (!cancelled) setVerifiedHospitals([]);
      });
    return () => {
      cancelled = true;
    };
  }, [center.lat, center.lng, radiusKm]);

  const handleUseGps = useCallback(() => {
    setError(null);
    if (!('geolocation' in navigator)) {
      setError('Location services are not available in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserCoords(next);
        setCenter(next);
        setLocationLabel('Your live GPS location');
        setSearchTrigger((n) => n + 1);
        announce('Live GPS location detected. Searching nearby hospitals and doctors.');
      },
      () => {
        setError(
          'Location permission was denied. Allow GPS access or type your city name in the location box.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [setUserCoords, announce]);

  const fallbackMapsUrl = useMemo(() => {
    const q = encodeURIComponent(`${specialty} ${kind}`.trim() || 'hospital');
    return `https://www.google.com/maps/search/${q}/@${center.lat},${center.lng},13z`;
  }, [specialty, kind, center.lat, center.lng]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSelectedPlaceId(null);
    setSearchTrigger((n) => n + 1);
  };

  const quickSpecialties = [
    { label: 'All Hospitals', kind: 'hospital' as const, spec: '' },
    { label: 'Orthopaedic', kind: 'doctor' as const, spec: 'orthopaedic' },
    { label: 'Maternity', kind: 'hospital' as const, spec: 'maternity' },
    { label: 'Cardiology', kind: 'doctor' as const, spec: 'cardiologist' },
    { label: 'Pediatrics', kind: 'doctor' as const, spec: 'pediatrician' },
    { label: 'Pharmacy', kind: 'pharmacy' as const, spec: '' },
  ];

  const showGoogle = sourceFilter === 'all' || sourceFilter === 'google';
  const showVerified = sourceFilter === 'all' || sourceFilter === 'verified';

  return (
    <div className="space-y-8">
      {/* Compact Editorial Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between py-2 space-y-5">
          <div className="space-y-3">
            <h1
              className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 max-w-2xl"
              style={{ textWrap: 'balance' }}
            >
              {copy.heroTitle}
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              {copy.heroSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleUseGps}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <LocateFixed className="w-4 h-4" />
              Use My GPS Location
            </button>
            <button
              type="button"
              onClick={() => onNavigateSaathi('मला जवळचा हाडांचा डॉक्टर शोधायचा आहे')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              Try Marathi Voice Query
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 tabular-nums">
            <span>Active center: {locationLabel}</span>
            <span aria-hidden="true">·</span>
            <span>
              {center.lat.toFixed(4)}, {center.lng.toFixed(4)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{googlePlaces.length} live Google results</span>
            <span aria-hidden="true">·</span>
            <span>{verifiedHospitals.length} verified registry</span>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 bg-slate-200 min-h-[220px]">
          <img
            src="/src/assets/images/jeevancare_hero_clinic_1797676791492.jpg"
            alt="Sunlit modern Indian multispecialty hospital courtyard reception"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* Live Search Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <form
          onSubmit={handleSearchSubmit}
          className="grid grid-cols-1 md:grid-cols-12 gap-3"
        >
          <div className="md:col-span-3 relative">
            <label htmlFor="city-input" className="block text-xs font-medium text-slate-600 mb-1">
              City or Area
            </label>
            <input
              id="city-input"
              type="text"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              placeholder="e.g., Pune, Nashik, Mumbai"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 min-h-[42px]"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="kind-select" className="block text-xs font-medium text-slate-600 mb-1">
              Facility Type
            </label>
            <select
              id="kind-select"
              value={kind}
              onChange={(e) => setKind(e.target.value as any)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 min-h-[42px]"
            >
              <option value="hospital">Hospitals</option>
              <option value="doctor">Doctors & Clinics</option>
              <option value="pharmacy">Pharmacies</option>
              <option value="dentist">Dental Clinics</option>
              <option value="physiotherapist">Physiotherapy</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="specialty-input" className="block text-xs font-medium text-slate-600 mb-1">
              Specialty or Name (optional)
            </label>
            <input
              id="specialty-input"
              type="text"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              placeholder="Orthopaedic, Maternity, ICU..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 min-h-[42px]"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="radius-select" className="block text-xs font-medium text-slate-600 mb-1">
              Radius
            </label>
            <select
              id="radius-select"
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 min-h-[42px]"
            >
              <option value={2}>Within 2 km</option>
              <option value={5}>Within 5 km</option>
              <option value={10}>Within 10 km</option>
              <option value={25}>Within 25 km</option>
            </select>
          </div>

          <div className="md:col-span-2 flex items-end">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium transition-colors whitespace-nowrap min-h-[42px]"
            >
              <Search className="w-4 h-4" />
              Search
            </button>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {quickSpecialties.map((q) => {
              const active = kind === q.kind && specialty === q.spec;
              return (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => {
                    setKind(q.kind);
                    setSpecialty(q.spec);
                    setSearchTrigger((n) => n + 1);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {q.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'google', 'verified'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setSourceFilter(mode)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  sourceFilter === mode
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode === 'all'
                  ? 'All Sources'
                  : mode === 'google'
                  ? 'Google Maps'
                  : 'Verified Registry'}
              </button>
            ))}
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-amber-300 bg-amber-50 text-amber-950 text-sm"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
          <a
            href={fallbackMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-amber-900 underline whitespace-nowrap"
          >
            Open in Google Maps
          </a>
        </div>
      )}

      {/* Split Map + Results Viewport */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Live Interactive Google Map */}
        <div className="lg:col-span-7 relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 h-[520px]">
          {GOOGLE_MAPS_API_KEY ? (
            <APIProvider
              apiKey={GOOGLE_MAPS_API_KEY}
              libraries={['places', 'marker']}
              language={language || 'en'}
              region="IN"
            >
              <GoogleMap
                mapId="DEMO_MAP_ID"
                defaultCenter={center}
                defaultZoom={13}
                gestureHandling="greedy"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                className="w-full h-full"
              >
                <MapSearchController
                  centerLat={center.lat}
                  centerLng={center.lng}
                  radiusKm={radiusKm}
                  kind={kind}
                  specialty={specialty}
                  searchTrigger={searchTrigger}
                  onResults={setGooglePlaces}
                  onError={setError}
                  onLoading={setLoading}
                  places={showGoogle ? googlePlaces : []}
                  verifiedHospitals={showVerified ? verifiedHospitals : []}
                  selectedPlaceId={selectedPlaceId}
                  onSelectPlace={setSelectedPlaceId}
                  cityQuery={cityQuery}
                  onPickCityCenter={(lat, lng, label) => {
                    setCenter({ lat, lng });
                    setLocationLabel(label);
                    setCityQuery(label);
                    setSearchTrigger((n) => n + 1);
                  }}
                />
              </GoogleMap>
            </APIProvider>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-3">
              <p className="text-sm font-medium text-slate-800">
                Interactive map requires a configured Google Maps API key.
              </p>
              <a
                href={fallbackMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium"
              >
                Open Live Search in Google Maps
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          )}
        </div>

        {/* Results Column */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col max-h-[520px]">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Nearby Healthcare Facilities
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {loading
                ? 'Searching...'
                : `${
                    (showVerified ? verifiedHospitals.length : 0) +
                    (showGoogle ? googlePlaces.length : 0)
                  } found`}
            </span>
          </div>

          <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
            {showVerified &&
              verifiedHospitals.map((h) => (
                <article
                  key={`row-v-${h.id}`}
                  onClick={() => setSelectedPlaceId(`v-${h.id}`)}
                  className={`p-4 cursor-pointer transition-colors ${
                    selectedPlaceId === `v-${h.id}` ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="text-[11px] font-medium text-blue-700 mb-0.5">
                    JeevanCare Verified · {h.category}
                    {h.weekendAvailable ? ' · Weekend Care' : ''}
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{h.name}</h3>
                    {h.distanceKm !== null && h.distanceKm !== undefined && (
                      <span className="text-xs font-mono text-slate-600 tabular-nums shrink-0">
                        {h.distanceKm} km
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{h.address}</p>
                  <div className="flex flex-wrap items-center gap-3 mt-2 text-xs">
                    <a
                      href={`tel:${h.emergencyPhone || h.contactPhone}`}
                      className="text-teal-700 font-medium hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {h.emergencyPhone || h.contactPhone}
                    </a>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onBookHospital(h.id);
                      }}
                      className="text-blue-700 font-medium hover:underline"
                    >
                      View Beds & Portal
                    </button>
                  </div>
                </article>
              ))}

            {loading && googlePlaces.length === 0 && (
              <div className="p-4 space-y-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="space-y-2 animate-pulse">
                    <div className="h-3 w-24 bg-slate-200 rounded" />
                    <div className="h-4 w-3/4 bg-slate-200 rounded" />
                    <div className="h-3 w-full bg-slate-100 rounded" />
                  </div>
                ))}
              </div>
            )}

            {showGoogle &&
              googlePlaces.map((p) => (
                <article
                  key={p.id}
                  onClick={() => setSelectedPlaceId(p.id)}
                  className={`p-4 cursor-pointer transition-colors ${
                    selectedPlaceId === p.id ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5 mb-0.5">
                    <span>Google Maps</span>
                    <span aria-hidden="true">·</span>
                    <span>{p.primaryType}</span>
                    {p.openNow !== null && p.openNow !== undefined && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className={p.openNow ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                          {p.openNow ? 'Open now' : 'Closed now'}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                      {p.name}
                    </h3>
                    {p.distanceKm !== null && (
                      <span className="text-xs font-mono text-slate-600 tabular-nums shrink-0">
                        {p.distanceKm} km
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{p.address}</p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs">
                    {p.rating !== undefined && (
                      <span className="inline-flex items-center gap-1 text-slate-700 tabular-nums">
                        <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                        {p.rating.toFixed(1)} ({p.userRatingCount ?? 0})
                      </span>
                    )}
                    {p.phone && (
                      <a
                        href={`tel:${p.phone}`}
                        onClick={(e) => e.stopPropagation()}
                        className="text-teal-700 font-medium hover:underline"
                      >
                        {p.phone}
                      </a>
                    )}
                    {p.googleMapsUri && (
                      <a
                        href={p.googleMapsUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-blue-700 font-medium hover:underline inline-flex items-center gap-1"
                      >
                        Directions
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    External Google listing — medical registration and live bed counts are not verified by JeevanCare; call to confirm.
                  </p>
                </article>
              ))}

            {!loading &&
              (!showGoogle || googlePlaces.length === 0) &&
              (!showVerified || verifiedHospitals.length === 0) && (
                <div className="p-8 text-center space-y-2">
                  <p className="text-sm font-medium text-slate-800">
                    No matching facilities found for this filter.
                  </p>
                  <p className="text-xs text-slate-500">
                    Try expanding the radius, clearing the specialty keyword, or registering a verified facility in Portals.
                  </p>
                </div>
              )}
          </div>
        </div>
      </section>
    </div>
  );
};
