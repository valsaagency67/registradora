/**
 * Cuentas: crear, renombrar, corregir el saldo inicial y eliminar.
 * Nu, Nequi y Efectivo se ofrecen como atajos. La tarjeta de crédito
 * llega en la etapa 3 (tiene reglas propias: no es plata que tengas).
 */
import { useState } from 'preact/hooks';
import { crearCuenta, editarCuenta, eliminarCuenta } from '../datos/estado';
import { useEstado } from '../datos/usarEstado';
import { evaluar } from '../dominio/calculadora';
import { formatearPesos } from '../dominio/dinero';
import { saldosPorCuenta } from '../dominio/saldos';
import { mostrarAviso } from '../ui/aviso';

const SUGERIDAS = ['Nu', 'Nequi', 'Efectivo', 'Bancolombia', 'Davivienda'];

export function Cuentas() {
  const { listo, cuentas, movimientos } = useEstado();
  const [abierta, setAbierta] = useState<string | null>(null);

  if (!listo) return <p class="nota centrado">Cargando…</p>;
  const saldos = saldosPorCuenta(cuentas, movimientos);
  const sugeridasLibres = SUGERIDAS.filter((n) => !cuentas.some((c) => c.nombre.toLowerCase() === n.toLowerCase()));

  return (
    <>
      <header class="encabezado">
        <h1>Cuentas</h1>
      </header>

      {cuentas.length > 0 && (
        <section class="tarjeta">
          <ul class="lista-simple">
            {cuentas.map((c) => (
              <li key={c.id} class="fila">
                <button class="fila-principal" onClick={() => setAbierta(abierta === c.id ? null : c.id)} aria-expanded={abierta === c.id}>
                  <span class="fila-titulo">{c.nombre}</span>
                  <span class="numero">{formatearPesos(saldos.get(c.id) ?? 0)}</span>
                </button>
                {abierta === c.id && (
                  <FormularioCuenta
                    nombreInicial={c.nombre}
                    saldoInicial={c.saldoInicial}
                    etiquetaSaldo="Saldo inicial"
                    ayuda="Lo que había en la cuenta antes de registrar movimientos. Si lo cambias, el saldo actual se ajusta."
                    textoBoton="Guardar cambios"
                    alEnviar={async (nombre, saldo) => {
                      await editarCuenta(c.id, { nombre, saldoInicial: saldo });
                      setAbierta(null);
                      mostrarAviso('Cuenta actualizada');
                    }}
                    alEliminar={async () => {
                      if (!window.confirm(`¿Eliminar la cuenta ${c.nombre}?`)) return;
                      const r = await eliminarCuenta(c.id);
                      if (r === 'tiene-movimientos') {
                        mostrarAviso('Esa cuenta tiene movimientos: no se puede eliminar todavía.');
                      } else {
                        setAbierta(null);
                        mostrarAviso('Cuenta eliminada');
                      }
                    }}
                  />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section class="tarjeta">
        <p class="etiqueta">{cuentas.length === 0 ? 'Crea tu primera cuenta' : 'Agregar cuenta'}</p>
        <NuevaCuenta sugeridas={sugeridasLibres} />
      </section>
    </>
  );
}

function NuevaCuenta({ sugeridas }: { sugeridas: string[] }) {
  // La key hace que el formulario se limpie tras crear cada cuenta.
  const [version, setVersion] = useState(0);
  const [nombre, setNombre] = useState('');

  return (
    <>
      {sugeridas.length > 0 && (
        <div class="fichas">
          {sugeridas.map((s) => (
            <button type="button" key={s} class={`ficha ${nombre === s ? 'elegida' : ''}`} onClick={() => setNombre(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
      <FormularioCuenta
        key={`${version}-${nombre}`}
        nombreInicial={nombre}
        saldoInicial={null}
        etiquetaSaldo="Saldo de hoy"
        ayuda="Lo que tienes ahora en esa cuenta."
        textoBoton="Crear cuenta"
        alEnviar={async (n, saldo) => {
          await crearCuenta(n, saldo);
          setNombre('');
          setVersion((v) => v + 1);
          mostrarAviso(`Cuenta ${n} creada`);
        }}
      />
    </>
  );
}

interface FormularioProps {
  nombreInicial: string;
  saldoInicial: number | null;
  etiquetaSaldo: string;
  ayuda: string;
  textoBoton: string;
  alEnviar: (nombre: string, saldo: number) => Promise<void>;
  alEliminar?: () => Promise<void>;
}

function FormularioCuenta(p: FormularioProps) {
  const [nombre, setNombre] = useState(p.nombreInicial);
  const [saldo, setSaldo] = useState(p.saldoInicial === null ? '' : String(p.saldoInicial));
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function enviar(e: Event) {
    e.preventDefault();
    setError('');
    // El saldo vacío cuenta como 0; si escriben algo, pasa por la calculadora
    // (acepta "1.500.000", "1500000", "1,5m"...).
    const r = saldo.trim() === '' ? ({ ok: true, valor: 0 } as const) : evaluar(saldo);
    if (!r.ok) return setError(`Saldo: ${r.error.toLowerCase()}`);
    setOcupado(true);
    try {
      await p.alEnviar(nombre, r.valor);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar');
      setOcupado(false);
    }
  }

  return (
    <form class="formulario" onSubmit={enviar}>
      <label class="etiqueta-campo">
        Nombre
        <input class="campo" type="text" value={nombre} maxLength={40} placeholder="Por ejemplo: Nu" onInput={(e) => setNombre(e.currentTarget.value)} />
      </label>
      <label class="etiqueta-campo">
        {p.etiquetaSaldo}
        <input class="campo" type="text" inputMode="numeric" value={saldo} placeholder="0" onInput={(e) => setSaldo(e.currentTarget.value)} />
      </label>
      <p class="nota">{p.ayuda}</p>
      {error && (
        <p class="error" role="alert">
          {error}
        </p>
      )}
      <button class="boton" type="submit" disabled={ocupado}>
        {p.textoBoton}
      </button>
      {p.alEliminar && (
        <button class="boton-peligro" type="button" onClick={p.alEliminar}>
          Eliminar cuenta
        </button>
      )}
    </form>
  );
}
