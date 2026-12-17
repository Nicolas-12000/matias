# ADR-010: Licencia del proyecto

- **Estado:** aceptada
- **Autor:** Nicolás Alejandro García Pasmiño

## Contexto

M.A.T.I.A.S. es a la vez producto, portafolio y posible negocio. El código debe poder leerse y estudiarse, pero nadie más debe poder venderlo ni ofrecerlo a sus clientes (por ejemplo, un gimnasio) sin permiso. También se quiere que el crédito del autor no se pierda en los forks.

## Decisión

Se usa **PolyForm Noncommercial License 1.0.0**, con el texto oficial sin modificar, más una sección de **términos adicionales** al final del archivo `LICENSE`:

- **Atribución:** quien distribuya o publique el software debe mostrar el crédito del autor en una pantalla visible y conservar los avisos de derechos.
- **Negocios:** el uso por un negocio o profesional para atender a sus clientes no es no comercial, aunque sea gratis.
- **Licencias comerciales:** solo el autor puede venderlas.
- **Nombre y logo:** no se licencian (ver `TRADEMARK.md`).
- Quien aporte código acepta un **CLA** (`CLA.md`) que le permite al autor relicenciar el aporte. La aceptación es implícita al abrir el PR (sin bot ni firma), para no desanimar a quien quiera ayudar; se refuerza con `CONTRIBUTING.md` y la plantilla de PR. Es menos fácil de probar que una firma explícita: si el proyecto crece o se vuelve negocio, conviene pasar a un bot de firma.

Los archivos de código llevan un encabezado SPDX con el identificador `LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution`. En `package.json` se usa `SEE LICENSE IN LICENSE`, porque npm no acepta `LicenseRef-` en ese campo.

La protección se refuerza con `CODEOWNERS` (los archivos legales solo los aprueba el autor) y con el workflow `license-guard`, que falla si falta el aviso, el encabezado SPDX o el crédito en la pantalla "Acerca de".

## Alternativas descartadas

- **MIT / Apache 2.0:** permiten vender el software y no obligan a mostrar el crédito en pantalla.
- **AGPL:** permite vender, y un competidor podría ofrecer el servicio si publica sus cambios.
- **BSL:** el código se vuelve abierto con el tiempo, lo contrario de lo que se busca.

## Consecuencias

- El proyecto es "código disponible, no comercial". No se llama *open source*.
- PolyForm Noncommercial también permite el uso de organizaciones benéficas, educativas, de investigación pública y gubernamentales. La cláusula "Negocios" solo aclara el caso de los negocios.
- **Términos adicionales no estándar: revisión de un abogado de propiedad intelectual antes de cualquier uso comercial.**
