# STIHL iMOW

Supervisa y controla tus robots cortacésped STIHL iMOW desde Gladys, a través de la nube de STIHL.

## Instalación

1. En Gladys, abre **Integraciones** y luego la tienda de integraciones externas.
2. Busca **STIHL iMOW** y pulsa **Instalar**.
3. Espera a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Introduce el **correo** y la **contraseña** de la cuenta que usas en la app STIHL iMOW y guarda. La integración inicia sesión en la nube de STIHL (hace falta internet, nada es local) y muestra el estado de la conexión. El botón **Probar la conexión** cuenta los cortacéspedes encontrados. El intervalo de actualización es de un minuto como mínimo.

Gladys guarda la contraseña y nunca se escribe en los logs.

## Uso

Abre la pestaña **Descubrimiento** y añade tus cortacéspedes. Cada uno tiene tres funciones: **Batería** (%), **Corte** (activado inicia el corte, desactivado lo envía a su base) y **Estado** (cortando, volviendo, en la base, cargando, en pausa, error).

## Escenas y paneles

- **Disparadores**: _Corte iniciado_, _Cortacésped en su base_, _Error del cortacésped_, _Batería baja_ (20 % o menos). Cada uno se filtra por cortacésped.
- **Acciones**: _Iniciar el corte_, _Volver a la base_, _Actualizar los cortacéspedes_.
- **Widget** _Cortacéspedes_: batería, estado y un botón para volver a la base por cada cortacésped.

## Ayuda

¿Una pregunta o un problema? Pregunta en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abre una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-stihl-imow/issues).

STIHL no publica una API oficial: la integración sigue la de la app web STIHL iMOW, que puede cambiar sin previo aviso.
