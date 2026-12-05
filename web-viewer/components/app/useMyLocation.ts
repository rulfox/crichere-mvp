import { useCallback, useEffect, useRef, useState } from "react";
import { appApi, type DistrictOption, type StateOption } from "@/lib/client/app-api";
import { currentPosition, mapsAvailable, reverseGeocode } from "@/lib/client/maps";
import { matchDistrict, matchState } from "@/lib/geo";

/** Whether Google Maps can be offered (read after hydration so server and client agree). */
export function useMapsAvailable(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one read of a browser-only fact after hydration
    setOn(mapsAvailable());
  }, []);
  return on;
}

export type Located = { state: StateOption; districts: DistrictOption[]; district: DistrictOption | null };

/**
 * "Use my location" (app useMyLocation, WEB-W4 D23): the device position, Google's reverse
 * geocoder, then the state and district matched to our lists. Asked only on a tap; any failure
 * (refused, no fix, outside our states) is silent, as in the app.
 */
export function useMyLocation(states: StateOption[]) {
  const available = useMapsAvailable();
  const [locating, setLocating] = useState(false);
  const busy = useRef(false);

  const locate = useCallback(async (): Promise<Located | null> => {
    if (busy.current) return null;
    busy.current = true;
    setLocating(true);
    try {
      const p = await currentPosition();
      const parts = await reverseGeocode(p.lat, p.lng);
      // A tap before the form's state list arrived still works: read the list here.
      let list = states;
      if (list.length === 0) {
        const r = await appApi.states();
        list = r.ok ? r.data : [];
      }
      const state = matchState(parts, list);
      if (!state) return null;
      const d = await appApi.districts(state.code);
      const districts = d.ok ? d.data : [];
      return { state, districts, district: matchDistrict(parts, districts) };
    } catch {
      return null;
    } finally {
      busy.current = false;
      setLocating(false);
    }
  }, [states]);

  return { available, locating, locate };
}
