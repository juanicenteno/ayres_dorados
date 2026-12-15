import React, { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import '../styles/contact.css';

// Web3Forms (https://web3forms.com): la access key vive en .env
// (PUBLIC_WEB3FORMS_ACCESS_KEY). Es pública por diseño.
// En Astro el prefijo PUBLIC_ es lo que la expone al cliente, y se
// inlinea en el bundle en tiempo de build.
const accessKey = import.meta.env.PUBLIC_WEB3FORMS_ACCESS_KEY;

const toastOptions = {
    style: {
        border: '1px solid #713200',
        padding: '16px',
        color: '#713200',
    },
    iconTheme: {
        primary: '#713200',
        secondary: '#FFFAEE',
    },
};

function Contact() {
    const form = useRef();
    const [isLoading, setIsLoading] = useState(false);

    const sendEmail = async (e) => {
        e.preventDefault();

        if (!accessKey) {
            console.error('Falta PUBLIC_WEB3FORMS_ACCESS_KEY en .env');
            toast.error('El formulario no está configurado', toastOptions);
            return;
        }

        setIsLoading(true); // Activamos el estado de carga

        const data = Object.fromEntries(new FormData(form.current).entries());

        try {
            // Web3Forms — sin backend ni SDK: POST directo con la access key
            const res = await fetch('https://api.web3forms.com/submit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    access_key: accessKey,
                    subject: `Consulta web — ${data.nombre}`,
                    from_name: 'Ayres Dorados Lodge (web)',
                    ...data,
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) throw new Error(json.message);
            form.current.reset();
            toast.success('Se ha enviado el mensaje correctamente', toastOptions);
        } catch {
            toast.error('Ha ocurrido un error', toastOptions);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <>
            <form className="form" ref={form} onSubmit={sendEmail}>
                {/* honeypot antispam de Web3Forms: oculto para humanos */}
                <input
                    type="checkbox"
                    name="botcheck"
                    tabIndex={-1}
                    autoComplete="off"
                    aria-hidden="true"
                    style={{ display: 'none' }}
                />
                <div className="input_container">
                    <span>Nombre
                        <small>*</small>
                    </span>
                    <input type="text" name="nombre" placeholder='Jhon Perez' required />
                </div>
                <div className="input_container">
                    <span>Email
                        <small>*</small>
                    </span>
                    <input type="email" name="email" placeholder='ayresdorados@gmail.com' required />
                </div>
                <div className="input_container">
                    <span>Teléfono
                        <small>*</small>
                    </span>
                    <input type="tel" name="telefono" placeholder='+54 9 11 7684-8037' required />
                </div>
                <div className="input_container">
                    <span>Mensaje
                        <small>*</small>
                    </span>
                    <textarea name="mensaje" placeholder='Esribe tu mensaje aquí...' required></textarea>
                </div>
                <div className="input_container">
                    <span>Check-In</span>
                    <input name="check_in" type="date" />
                </div>
                <div className="input_container">
                    <span>Check-Out</span>
                    <input name="check_out" type="date" />
                </div>

                {!isLoading ? (
                    <div className="submit_button">
                        <input aria-label='enviar una consulta' type="submit" value="Enviar" style={{ cursor: "pointer" }} />
                    </div>
                ) : (
                    <div className="spinner">
                        <svg className="throbber" viewBox="0 0 100 100">
                            <defs>
                                <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stopColor="#d4af3733" />   {/* tono más transparente */}
                                    <stop offset="40%" stopColor="#d4af37cc" />  {/* tono medio */}
                                    <stop offset="100%" stopColor="#d4af37" />   {/* tono sólido */}
                                </linearGradient>
                            </defs>
                            <circle
                                className="arc"
                                cx="50"
                                cy="50"
                                r="40"
                                stroke="url(#grad1)"
                                fill="none"
                            />
                        </svg>

                    </div>
                )}
            </form>
        </>
    )
}

export default Contact
