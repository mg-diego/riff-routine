import { useEffect, useRef } from 'react';
import { setSounding } from '@/lib/sounding';

/** Reports this player as sounding while `playing` (lib/sounding). */
export function useSounding(playing: boolean) {
  const source = useRef({});
  useEffect(() => {
    const id = source.current;
    setSounding(id, playing);
    return () => setSounding(id, false);
  }, [playing]);
}
