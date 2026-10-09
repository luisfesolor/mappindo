import "server-only";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { DomainError } from "@/lib/errors";
function config(privateFile: boolean) {
  const {
    S3_ENDPOINT: endpoint,
    S3_REGION: region,
  } = process.env;
  const prefix = privateFile ? "S3_PRIVATE" : "S3_PUBLIC";
  const scopedKey = process.env[`${prefix}_ACCESS_KEY_ID`];
  const scopedSecret = process.env[`${prefix}_SECRET_ACCESS_KEY`];
  // A partially migrated pair must fail closed, never mix scopes. Legacy
  // credentials remain compatible with existing QA/staging until rotated.
  const scoped = Boolean(scopedKey || scopedSecret);
  const accessKeyId = scoped ? scopedKey : process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = scoped ? scopedSecret : process.env.S3_SECRET_ACCESS_KEY;
  if (!endpoint || !region || !accessKeyId || !secretAccessKey)
    throw new DomainError(
      "El almacenamiento todavía no está configurado.",
      503,
    );
  return new S3Client({
    endpoint,
    region,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
  });
}
function bucket(privateFile: boolean) {
  const value = privateFile
    ? process.env.S3_PRIVATE_BUCKET
    : process.env.S3_PUBLIC_BUCKET;
  if (!value)
    throw new DomainError(
      "El almacenamiento todavía no está configurado.",
      503,
    );
  if (process.env.S3_PRIVATE_BUCKET === process.env.S3_PUBLIC_BUCKET)
    throw new DomainError(
      "Configura buckets distintos para fotos y documentos.",
      503,
    );
  return value;
}
export async function presignUpload(key: string, mime: string, size: number) {
  return getSignedUrl(
    config(true),
    new PutObjectCommand({
      Bucket: bucket(true),
      Key: key,
      ContentType: mime,
      ContentLength: size,
    }),
    {
      expiresIn: 300,
      signableHeaders: new Set(["content-type", "content-length"]),
    },
  );
}
export async function readPending(key: string, mime: string, size: number) {
  const client = config(true);
  const params = { Bucket: bucket(true), Key: key };
  const head = await client.send(new HeadObjectCommand(params));
  if (
    head.ContentLength !== size ||
    head.ContentType !== mime ||
    size > 8 * 1024 * 1024
  )
    throw new DomainError("El tamaño o formato del archivo no coincide.");
  const response = await client.send(
    new GetObjectCommand({ ...params, IfMatch: head.ETag }),
  );
  if (!response.Body) throw new DomainError("No recibimos el archivo.");
  const parts: Uint8Array[] = [];
  let count = 0;
  for await (const part of response.Body as AsyncIterable<Uint8Array>) {
    count += part.length;
    if (count > size)
      throw new DomainError("El archivo supera el tamaño permitido.", 413);
    parts.push(part);
  }
  if (count !== size) throw new DomainError("El archivo está incompleto.");
  return Buffer.concat(parts);
}
export async function put(
  key: string,
  body: Buffer,
  type: string,
  privateFile: boolean,
) {
  await config(privateFile).send(
    new PutObjectCommand({
      Bucket: bucket(privateFile),
      Key: key,
      Body: body,
      ContentType: type,
      CacheControl: privateFile
        ? "private, no-store"
        : "public, max-age=31536000, immutable",
    }),
  );
}
export async function remove(key: string, privateFile: boolean) {
  await config(privateFile).send(
    new DeleteObjectCommand({ Bucket: bucket(privateFile), Key: key }),
  );
}
export async function privateDownload(key: string) {
  return getSignedUrl(
    config(true),
    new GetObjectCommand({
      Bucket: bucket(true),
      Key: key,
      ResponseContentDisposition: "attachment",
      ResponseCacheControl: "private, no-store",
    }),
    { expiresIn: 60 },
  );
}
export function publicImage(key: string) {
  const origin = process.env.S3_PUBLIC_ORIGIN;
  if (!origin) return "";
  return `${origin.replace(/\/$/, "")}/${key.split("/").map(encodeURIComponent).join("/")}`;
}
