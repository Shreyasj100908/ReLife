import { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  LocateFixed,
  MapPin,
  Phone,
  Search,
  Star,
} from 'lucide-react';

interface DonationPlace {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  rating?: number;
  userRatingCount?: number;
  googleMapsURI?: string;
  phoneNumber?: string;
  isOpenNow?: boolean;
  weekdayText?: string[];
}

interface DonationCategory {
  id: string;
  label: string;
  queryPrefix: string;
}

const DONATION_CATEGORIES: DonationCategory[] = [
  { id: 'all', label: 'All Centers', queryPrefix: 'donation center charity thrift store' },
  { id: 'clothes', label: 'Clothes & Textiles', queryPrefix: 'clothes donation center charity' },
  { id: 'books', label: 'Books & Stationery', queryPrefix: 'book donation library charity' },
  { id: 'ewaste', label: 'Electronics & E-Waste', queryPrefix: 'electronics recycling e-waste drop off donation' },
  { id: 'furniture', label: 'Furniture & Home', queryPrefix: 'furniture donation thrift store' },
  { id: 'ngo', label: 'NGOs & Shelters', queryPrefix: 'NGO charity donation food bank shelter' },
];

const DONATION_READINESS = [
  {
    title: 'Clothes & shoes',
    tip: 'Clean, dry, paired, and free of large tears or heavy stains. Worn-out fabric goes to textile recycling.',
  },
  {
    title: 'Books & stationery',
    tip: 'Intact pages and spines with minimal markings. Unusable torn paper belongs in dry paper recycling.',
  },
  {
    title: 'Electronics & chargers',
    tip: 'Factory-reset devices and remove personal accounts. Broken or swollen batteries must go to e-waste drop-off.',
  },
  {
    title: 'Household & kitchen',
    tip: 'Washed, complete sets with no sharp cracks or mold so shelters can distribute them immediately.',
  },
];

const DEFAULT_CENTER = { lat: 20.5937, lng: 78.9629 };
const DEFAULT_ZOOM = 5;

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const upper = msg.toUpperCase();
  return (
    upper.includes('429') ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('OVER_QUERY_LIMIT') ||
    upper.includes('QUOTA')
  );
}

interface SearchControllerProps {
  requestKey: string;
  textQuery: string;
  biasCenter: { lat: number; lng: number } | null;
  places: DonationPlace[];
  selectedPlaceId: string | null;
  onResults: (results: DonationPlace[], center?: { lat: number; lng: number }) => void;
  onLoading: (loading: boolean) => void;
  onError: (msg: string | null) => void;
  onSelectPlace: (id: string | null) => void;
}

function DonationMapController({
  requestKey,
  textQuery,
  biasCenter,
  places,
  selectedPlaceId,
  onResults,
  onLoading,
  onError,
  onSelectPlace,
}: SearchControllerProps) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const coreLib = useMapsLibrary('core');
  const lastFetchedKeyRef = useRef<string>('');
  const inFlightRef = useRef<boolean>(false);

  const biasLat = biasCenter?.lat ?? null;
  const biasLng = biasCenter?.lng ?? null;

  useEffect(() => {
    if (!placesLib || !requestKey || !textQuery) return;
    if (lastFetchedKeyRef.current === requestKey || inFlightRef.current) return;

    let cancelled = false;
    inFlightRef.current = true;
    lastFetchedKeyRef.current = requestKey;
    onLoading(true);
    onError(null);

    const run = async () => {
      try {
        const searchRequest: Parameters<typeof placesLib.Place.searchByText>[0] = {
          textQuery,
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'rating',
            'userRatingCount',
            'googleMapsURI',
            'nationalPhoneNumber',
            'regularOpeningHours',
          ],
          maxResultCount: 10,
        };

        if (biasLat !== null && biasLng !== null) {
          searchRequest.locationBias = {
            center: { lat: biasLat, lng: biasLng },
            radius: 15000,
          };
        }

        const { places: rawPlaces } = await placesLib.Place.searchByText(searchRequest);
        if (cancelled) return;

        const mapped: DonationPlace[] = [];
        for (const p of rawPlaces || []) {
          const loc = p.location;
          if (!loc) continue;
          const lat = typeof loc.lat === 'function' ? loc.lat() : Number((loc as unknown as { lat: number }).lat);
          const lng = typeof loc.lng === 'function' ? loc.lng() : Number((loc as unknown as { lng: number }).lng);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

          const hours = p.regularOpeningHours as
            | { openNow?: boolean; weekdayDescriptions?: string[] }
            | undefined;

          mapped.push({
            id: p.id || `${lat}-${lng}-${mapped.length}`,
            name: p.displayName || 'Donation Center',
            address: p.formattedAddress || 'Address available in Google Maps',
            lat,
            lng,
            rating: typeof p.rating === 'number' ? p.rating : undefined,
            userRatingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : undefined,
            googleMapsURI: p.googleMapsURI || undefined,
            phoneNumber: p.nationalPhoneNumber || undefined,
            isOpenNow: typeof hours?.openNow === 'boolean' ? hours.openNow : undefined,
            weekdayText: Array.isArray(hours?.weekdayDescriptions) ? hours.weekdayDescriptions : undefined,
          });
        }

        if (mapped.length === 0) {
          onResults([]);
          onError('No donation centers matched this search. Try a broader city name or another category.');
          return;
        }

        const first = mapped[0];
        onResults(mapped, { lat: first.lat, lng: first.lng });

        if (map && coreLib) {
          const bounds = new coreLib.LatLngBounds();
          for (const item of mapped) {
            bounds.extend({ lat: item.lat, lng: item.lng });
          }
          if (biasLat !== null && biasLng !== null) {
            bounds.extend({ lat: biasLat, lng: biasLng });
          }
          map.fitBounds(bounds, 48);
        }
      } catch (err) {
        if (cancelled) return;
        console.error('Places searchByText failed:', err);
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          onError('Google Maps search limit reached for now. Please try again later.');
        } else {
          onError('Could not load nearby donation centers. Check your location text or network and retry.');
        }
        onResults([]);
      } finally {
        inFlightRef.current = false;
        if (!cancelled) onLoading(false);
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [placesLib, coreLib, map, requestKey, textQuery, biasLat, biasLng, onResults, onLoading, onError]);

  useEffect(() => {
    if (!map || !selectedPlaceId) return;
    const found = places.find((p) => p.id === selectedPlaceId);
    if (found) {
      map.panTo({ lat: found.lat, lng: found.lng });
      const currentZoom = map.getZoom() ?? 12;
      if (currentZoom < 14) map.setZoom(14);
    }
  }, [map, selectedPlaceId, places]);

  const selectedPlace = places.find((p) => p.id === selectedPlaceId) || null;

  return (
    <>
      {biasCenter && (
        <AdvancedMarker position={biasCenter} title="Your search location">
          <Pin background="#14532d" borderColor="#ffffff" glyphColor="#ffffff" />
        </AdvancedMarker>
      )}

      {places.map((place, index) => {
        const isSelected = place.id === selectedPlaceId;
        return (
          <AdvancedMarker
            key={place.id}
            position={{ lat: place.lat, lng: place.lng }}
            title={place.name}
            onClick={() => onSelectPlace(place.id)}
          >
            <Pin
              background={isSelected ? '#14532d' : '#16a34a'}
              borderColor="#ffffff"
              glyphColor="#ffffff"
              glyphText={String(index + 1)}
              scale={isSelected ? 1.15 : 1}
            />
          </AdvancedMarker>
        );
      })}

      {selectedPlace && (
        <InfoWindow
          position={{ lat: selectedPlace.lat, lng: selectedPlace.lng }}
          onCloseClick={() => onSelectPlace(null)}
        >
          <div className="p-1 max-w-[240px] text-[#111a16] space-y-1.5">
            <div className="font-semibold text-sm text-[#14532d] leading-snug">
              {selectedPlace.name}
            </div>
            <div className="text-xs text-[#52625a] leading-snug">
              {selectedPlace.address}
            </div>
            {typeof selectedPlace.rating === 'number' && (
              <div className="text-xs text-[#111a16] font-medium">
                {selectedPlace.rating.toFixed(1)} ★
                {selectedPlace.userRatingCount ? ` (${selectedPlace.userRatingCount} reviews)` : ''}
              </div>
            )}
            {selectedPlace.phoneNumber && (
              <div className="text-xs text-[#52625a]">{selectedPlace.phoneNumber}</div>
            )}
            {selectedPlace.googleMapsURI && (
              <a
                href={selectedPlace.googleMapsURI}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#16a34a] hover:underline pt-0.5"
              >
                Open in Google Maps
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function DonateView() {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const [categoryId, setCategoryId] = useState<string>('all');
  const [locationInput, setLocationInput] = useState<string>('');
  const [userCenter, setUserCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);

  const [activeQuery, setActiveQuery] = useState<string>('');
  const [activeBias, setActiveBias] = useState<{ lat: number; lng: number } | null>(null);
  const [requestSeq, setRequestSeq] = useState<number>(0);

  const [places, setPlaces] = useState<DonationPlace[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeCategory =
    DONATION_CATEGORIES.find((c) => c.id === categoryId) ?? DONATION_CATEGORIES[0];

  const triggerSearch = useCallback(
    (locText: string, center: { lat: number; lng: number } | null, catId: string) => {
      const cat = DONATION_CATEGORIES.find((c) => c.id === catId) ?? DONATION_CATEGORIES[0];
      const trimmed = locText.trim();

      if (!trimmed && !center) {
        setErrorMsg('Use "Detect my location" or enter a city or neighborhood to find nearby donation centers.');
        return;
      }

      const query = trimmed ? `${cat.queryPrefix} in ${trimmed}` : cat.queryPrefix;
      setActiveQuery(query);
      setActiveBias(trimmed ? null : center);
      setSelectedPlaceId(null);
      setRequestSeq((n) => n + 1);
    },
    []
  );

  function handleDetectLocation() {
    if (!navigator.geolocation) {
      setErrorMsg('Location detection is not supported in this browser. Type your city or area instead.');
      return;
    }
    setIsLocating(true);
    setErrorMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextCenter = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserCenter(nextCenter);
        setLocationInput('');
        setIsLocating(false);
        triggerSearch('', nextCenter, categoryId);
      },
      (geoErr) => {
        setIsLocating(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setErrorMsg('Location permission was blocked. Enter your city, campus, or neighborhood in the search box instead.');
        } else {
          setErrorMsg('Unable to detect your location right now. Enter your city or neighborhood to search.');
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  }

  function handleSelectCategory(nextCatId: string) {
    setCategoryId(nextCatId);
    if (locationInput.trim() || userCenter) {
      triggerSearch(locationInput, userCenter, nextCatId);
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!locationInput.trim() && !userCenter) {
      setErrorMsg('Enter a city or neighborhood name, or tap "Detect my location".');
      return;
    }
    triggerSearch(locationInput, userCenter, categoryId);
  }

  const handleResults = useCallback((results: DonationPlace[]) => {
    setPlaces(results);
    if (results.length > 0) {
      setSelectedPlaceId(results[0].id);
    }
  }, []);

  const requestKey = requestSeq > 0 ? `${requestSeq}|${activeQuery}|${activeBias?.lat ?? ''}|${activeBias?.lng ?? ''}` : '';

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#e2e8e4] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#111a16] tracking-tight">Donate Nearby</h1>
          <p className="text-sm text-[#52625a] mt-1">
            Locate verified donation centers, thrift stores, NGOs, and e-waste drop-offs for usable items.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDetectLocation}
          disabled={isLocating}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#14532d] text-white text-xs font-semibold hover:bg-[#114526] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isLocating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          {isLocating ? 'Detecting...' : 'Detect my location'}
        </button>
      </div>

      <div className="bg-white border border-[#e2e8e4] rounded-xl p-5 space-y-3.5">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6a7a72] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={locationInput}
              onChange={(e) => setLocationInput(e.target.value)}
              placeholder="Enter city, area, or neighborhood (e.g. Pune, Bengaluru, Austin)"
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#f8faf9] border border-[#e2e8e4] rounded-lg text-[#111a16] placeholder:text-[#6a7a72] focus:outline-none focus:ring-2 focus:ring-[#14532d]/20 focus:border-[#14532d]"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="px-5 py-2.5 rounded-lg bg-[#14532d] text-white text-xs font-semibold hover:bg-[#114526] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isLoading ? 'Searching...' : 'Find places'}
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {DONATION_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleSelectCategory(cat.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                categoryId === cat.id
                  ? 'bg-[#edf4ef] border-[#14532d]/30 text-[#14532d] font-semibold'
                  : 'bg-[#f8faf9] border-[#e2e8e4] text-[#52625a] hover:text-[#111a16]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {userCenter && !locationInput.trim() && (
          <div className="text-xs text-[#16a34a] font-medium">
            Using your current location to search {activeCategory.label.toLowerCase()}.
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-xs text-[#991b1b]">
            {errorMsg}
          </div>
        )}
      </div>

      {!apiKey ? (
        <div className="bg-white border border-[#e2e8e4] rounded-xl p-10 text-center space-y-2">
          <MapPin className="w-7 h-7 text-[#6a7a72] mx-auto" aria-hidden="true" />
          <div className="text-sm font-semibold text-[#111a16]">Google Maps is not configured</div>
          <p className="text-xs text-[#6a7a72] max-w-md mx-auto">
            Add your Google Maps API key in environment settings to view live nearby donation centers.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 bg-white border border-[#e2e8e4] rounded-xl overflow-hidden">
            <div className="h-[440px] w-full relative">
              <APIProvider apiKey={apiKey} libraries={['places', 'marker', 'core']}>
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  defaultCenter={DEFAULT_CENTER}
                  defaultZoom={DEFAULT_ZOOM}
                  gestureHandling="greedy"
                  disableDefaultUI={false}
                  style={{ width: '100%', height: '100%' }}
                >
                  <DonationMapController
                    requestKey={requestKey}
                    textQuery={activeQuery}
                    biasCenter={activeBias}
                    places={places}
                    selectedPlaceId={selectedPlaceId}
                    onResults={handleResults}
                    onLoading={setIsLoading}
                    onError={setErrorMsg}
                    onSelectPlace={setSelectedPlaceId}
                  />
                </GoogleMap>
              </APIProvider>
            </div>
            <div className="px-4 py-2.5 border-t border-[#edf1ee] text-[11px] text-[#6a7a72] flex flex-wrap items-center justify-between gap-2">
              <span>Locations powered by Google Maps Platform.</span>
              {places.length > 0 && (
                <span className="font-mono tabular-nums text-[#111a16] font-medium">
                  {places.length} location{places.length === 1 ? '' : 's'} found
                </span>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#e2e8e4] rounded-xl overflow-hidden flex flex-col max-h-[484px]">
            <div className="px-5 py-3.5 border-b border-[#edf1ee] flex items-center justify-between shrink-0">
              <h2 className="text-sm font-semibold text-[#111a16]">Nearby suggestions</h2>
              {isLoading && <Loader2 className="w-4 h-4 animate-spin text-[#16a34a]" aria-hidden="true" />}
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#edf1ee]">
              {isLoading && places.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#6a7a72] space-y-2">
                  <Loader2 className="w-5 h-5 animate-spin text-[#16a34a] mx-auto" aria-hidden="true" />
                  <div>Finding donation centers...</div>
                </div>
              ) : places.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#6a7a72] space-y-2">
                  <MapPin className="w-6 h-6 text-[#b8c4bc] mx-auto" aria-hidden="true" />
                  <div className="font-semibold text-[#111a16]">Search to see live locations</div>
                  <p className="leading-relaxed">
                    Select &ldquo;Detect my location&rdquo; or enter your city to discover NGOs, thrift stores, book drives, and e-waste drop-offs.
                  </p>
                </div>
              ) : (
                places.map((place, idx) => {
                  const selected = place.id === selectedPlaceId;
                  return (
                    <div
                      key={place.id}
                      onClick={() => setSelectedPlaceId(place.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedPlaceId(place.id);
                        }
                      }}
                      className={`p-4 space-y-2 cursor-pointer ${
                        selected ? 'bg-[#edf4ef]/75' : 'hover:bg-[#f8faf9]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className="w-6 h-6 rounded-full bg-[#14532d] text-white text-xs font-mono font-semibold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#111a16] leading-snug">
                              {place.name}
                            </div>
                            <div className="text-xs text-[#52625a] mt-0.5 leading-snug">
                              {place.address}
                            </div>
                          </div>
                        </div>
                        {typeof place.isOpenNow === 'boolean' && (
                          <span
                            className={`text-[11px] font-semibold shrink-0 ${
                              place.isOpenNow ? 'text-[#16a34a]' : 'text-[#9a3412]'
                            }`}
                          >
                            {place.isOpenNow ? 'Open' : 'Closed'}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 pl-8 text-xs text-[#52625a]">
                        {typeof place.rating === 'number' && (
                          <span className="inline-flex items-center gap-1 text-[#111a16] font-medium tabular-nums">
                            <Star className="w-3.5 h-3.5 text-[#16a34a] fill-[#16a34a]" aria-hidden="true" />
                            {place.rating.toFixed(1)}
                            {place.userRatingCount ? ` (${place.userRatingCount})` : ''}
                          </span>
                        )}
                        {place.phoneNumber && (
                          <a
                            href={`tel:${place.phoneNumber}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 hover:text-[#111a16]"
                          >
                            <Phone className="w-3 h-3" aria-hidden="true" />
                            {place.phoneNumber}
                          </a>
                        )}
                        {place.googleMapsURI && (
                          <a
                            href={place.googleMapsURI}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 font-semibold text-[#14532d] hover:underline"
                          >
                            Directions
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      <section className="bg-[#edf4ef]/75 border border-[#dce8df] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#16a34a]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[#111a16]">
            Quick check: Ready to donate vs. recycle
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {DONATION_READINESS.map((item) => (
            <div key={item.title} className="bg-white border border-[#e2e8e4] rounded-xl p-4 space-y-1">
              <div className="text-xs font-semibold text-[#111a16]">{item.title}</div>
              <p className="text-xs text-[#52625a] leading-relaxed">{item.tip}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
