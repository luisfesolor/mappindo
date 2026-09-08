import "server-only";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { DomainError } from "@/lib/errors";
function config() {
  const {
    S3_ENDPOINT: endpoint,
    S3_REGION: region,
    S3_ACCESS_KEY_ID: accessKeyId,
    S3_SECRET_ACCESS_KEY: secretAccessKey,
  } = process.env;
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
  return value;
}
export async function put(
  key: string,
  body: Buffer,
  type: string,
  privateFile: boolean,
) {
  await config().send(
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
  await config().send(
    new DeleteObjectCommand({ Bucket: bucket(privateFile), Key: key }),
  );
}
export async function privateDownload(key: string) {
  return getSignedUrl(
    config(),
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
