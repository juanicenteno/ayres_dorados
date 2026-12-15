import { Toaster } from 'react-hot-toast';

// Un ÚNICO Toaster para todo el sitio, montado desde Layout.astro.
//
// react-hot-toast pinta cada toast en TODOS los <Toaster> que estén
// montados. Antes había uno en Booking (que el Layout monta en todas
// las páginas) y otro en Contact, así que en /contacto cada aviso
// aparecía duplicado: arriba y abajo a la vez.
//
// Si agregás un componente que use toast(), NO le pongas su propio
// <Toaster>: alcanza con este.
export default function AppToaster() {
    return <Toaster position="top-center" />;
}
