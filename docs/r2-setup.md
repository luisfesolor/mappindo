# Almacenamiento local con Cloudflare R2

Configura en `.env` (ignorado por Git): `S3_ENDPOINT`, `S3_REGION=auto`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BUCKET`, `S3_PRIVATE_BUCKET` y `S3_PUBLIC_ORIGIN`.

Usa dos buckets distintos y una credencial S3 con lectura/escritura de objetos limitada a esos buckets. El bucket privado no debe tener dominio público ni acceso r2.dev habilitado. El dominio HTTPS del bucket público se usa solo para fotografías ya validadas. Reinicia la aplicación tras cambiar estas variables.

Para producción, usa parejas distintas por bucket: `S3_PUBLIC_ACCESS_KEY_ID` / `S3_PUBLIC_SECRET_ACCESS_KEY` y `S3_PRIVATE_ACCESS_KEY_ID` / `S3_PRIVATE_SECRET_ACCESS_KEY`. La configuración legacy anterior se conserva para QA/staging existentes; una pareja nueva incompleta se rechaza y nunca se mezcla con la anterior. Los backups necesitan un tercer bucket y credenciales fuera de la app. Consulta [preparación de producción y evidencia pendiente](production-trust-storage.md) antes de configurar un entorno nuevo.

En el bucket privado, configura CORS para permitir la subida directa desde el origen de la aplicación:

```json
[{"AllowedOrigins":["http://localhost:3000"],"AllowedMethods":["PUT"],"AllowedHeaders":["Content-Type"],"MaxAgeSeconds":300}]
```

En producción reemplaza el origen por el dominio exacto de Mappindo. No uses `*`. Configura una regla de ciclo de vida que elimine únicamente el prefijo `pending/` después de un día. No apliques esa regla a `verification/`.

Flujo: el backend autoriza una intención de carga → emite un PUT firmado por cinco minutos al bucket privado → el navegador sube el archivo → el backend verifica tamaño, MIME y contenido → convierte imágenes a WebP sin metadatos → escribe una key nueva definitiva → registra metadata en PostgreSQL → elimina el objeto temporal. Una URL de carga reutilizada nunca modifica la key definitiva. La portada se vincula al tour al guardar su borrador; el backend comprueba proveedor y tour.

El administrador obtiene enlaces de descarga privada de 60 segundos, con control de rol, auditoría y `no-store`. No se devuelve la key ni una URL pública de los documentos al proveedor. Los PDF se descargan como adjuntos y nunca se incrustan en la página.

Los archivos que se suben pero no se vinculan a un tour y las versiones de portada reemplazadas necesitan una política operativa de limpieza; no borres por antigüedad todo el prefijo `tours/`, pues contiene fotos en uso.

Referencias: [URLs prefirmadas](https://developers.cloudflare.com/r2/api/s3/presigned-urls/) y [CORS de R2](https://developers.cloudflare.com/r2/buckets/cors/).
