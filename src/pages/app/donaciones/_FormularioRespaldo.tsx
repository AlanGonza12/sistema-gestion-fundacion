import { useState } from 'react';
import { actions } from './_clienteActions';
import Boton from '@/components/ui/Boton';
import Selector from '@/components/ui/Selector';
import { asociarRespaldoSchema } from '@/modules/donaciones/schemas';
import { ETIQUETAS_RESPALDO, opciones } from '@/modules/donaciones/presentacion';

export default function FormularioRespaldo({ donacionId, evidencias }: { donacionId: string; evidencias: { id: string; nombre_archivo: string }[] }) {
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  async function asociar(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (guardando) return;
    const valor = asociarRespaldoSchema.safeParse({ ...Object.fromEntries(new FormData(event.currentTarget)), donacionId });
    if (!valor.success) { setError('Selecciona un archivo y un tipo de respaldo.'); return; }
    setError(''); setGuardando(true);
    try {
      const resultado = await actions.donaciones.asociarRespaldo(valor.data);
      if (resultado.error) setError(resultado.error.message);
      else window.location.reload();
    } catch { setError('No se pudo conectar. Intenta nuevamente; la Donación conserva sus datos y estado.'); }
    finally { setGuardando(false); }
  }
  return <form onSubmit={asociar} className="space-y-4" aria-busy={guardando}>
    {error && <p role="alert" className="text-urgencia-rojo">{error}</p>}
    <fieldset disabled={guardando} className="grid gap-4 md:grid-cols-2">
      <legend className="mb-3 font-semibold">Asociar archivo existente</legend>
      <Selector name="evidenciaId" label="Archivo privado de esta Donación" required opciones={evidencias.map((e) => ({ valor: e.id, etiqueta: e.nombre_archivo }))} />
      <Selector name="tipoRespaldo" label="Tipo de respaldo" required opciones={opciones(ETIQUETAS_RESPALDO)} />
    </fieldset>
    <Boton className="archivos-primario" type="submit" cargando={guardando}>Asociar respaldo</Boton>
  </form>;
}
