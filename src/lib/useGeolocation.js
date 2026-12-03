import { useCallback, useState } from 'react';

/**
 * Wrapper around the browser Geolocation API with a friendly failure state.
 * Returns a manually settable location so the demo can work without GPS.
 */
export function useGeolocation(initial = null) {
  const [location, setLocation] = useState(initial);
  const [status, setStatus] = useState('idle'); // idle | loading | granted | denied | unsupported | manual

  const request = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('unsupported');
      return Promise.resolve(null);
    }
    setStatus('loading');
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = {
            lat: +pos.coords.latitude.toFixed(5),
            lng: +pos.coords.longitude.toFixed(5),
          };
          setLocation(coords);
          setStatus('granted');
          resolve(coords);
        },
        () => {
          setStatus('denied');
          resolve(null);
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 }
      );
    });
  }, []);

  const setManually = useCallback((coords) => {
    setLocation(coords);
    setStatus('manual');
  }, []);

  const clear = useCallback(() => {
    setLocation(null);
    setStatus('idle');
  }, []);

  return { location, status, request, setManually, clear };
}
