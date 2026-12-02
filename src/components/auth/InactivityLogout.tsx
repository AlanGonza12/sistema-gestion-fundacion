import { useEffect } from 'react';

interface Props {
  minutos: number;
}

const EVENTOS_ACTIVIDAD = ['click', 'keydown', 'pointermove', 'scroll', 'touchstart'];

export default function InactivityLogout({ minutos }: Props) {
  useEffect(() => {
    let timeoutId: number | undefined;
    const milisegundos = minutos * 60 * 1000;

    function reiniciarTemporizador() {
      if (timeoutId) window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        window.location.assign('/logout?reason=inactive');
      }, milisegundos);
    }

    for (const evento of EVENTOS_ACTIVIDAD) {
      window.addEventListener(evento, reiniciarTemporizador, { passive: true });
    }

    reiniciarTemporizador();

    return () => {
      if (timeoutId) window.clearTimeout(timeoutId);
      for (const evento of EVENTOS_ACTIVIDAD) {
        window.removeEventListener(evento, reiniciarTemporizador);
      }
    };
  }, [minutos]);

  return null;
}
