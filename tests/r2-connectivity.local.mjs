import { config } from "dotenv";
import { randomUUID } from "node:crypto";
import {
  S3Client,
  HeadBucketCommand,
  PutObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
config({ quiet: true });
const required = [
  "S3_ENDPOINT",
  "S3_REGION",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "S3_PRIVATE_BUCKET",
  "S3_PUBLIC_BUCKET",
  "S3_PUBLIC_ORIGIN",
];
let valid = true;
for (const name of required) {
  const value = process.env[name];
  let status = value?.trim() ? "configurado" : "ausente";
  if (
    status === "configurado" &&
    (name === "S3_ENDPOINT" || name === "S3_PUBLIC_ORIGIN")
  ) {
    try {
      const u = new URL(value);
      if (
        u.protocol !== "https:" ||
        u.username ||
        u.password ||
        u.search ||
        u.hash
      )
        status = "inválido";
    } catch {
      status = "inválido";
    }
  }
  if (name === "S3_REGION" && value && value !== "auto") status = "inválido";
  if (
    name === "S3_PRIVATE_BUCKET" &&
    value &&
    value === process.env.S3_PUBLIC_BUCKET
  )
    status = "inválido";
  console.log(`${name}: ${status}`);
  valid &&= status === "configurado";
}
if (!valid) process.exit(1);
const client = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
  },
  forcePathStyle: true,
  requestChecksumCalculation: "WHEN_REQUIRED",
  maxAttempts: 1,
});
const params = {
  Bucket: process.env.S3_PRIVATE_BUCKET,
  Key: `pending/r2-connectivity-test-${randomUUID()}`,
};
let attemptedPut = false;
let step = "HeadBucket privado";
try {
  await client.send(new HeadBucketCommand({ Bucket: params.Bucket }), {
    abortSignal: AbortSignal.timeout(12000),
  });
  console.log(`${step}: OK`);
  step = "HeadBucket público";
  await client.send(
    new HeadBucketCommand({ Bucket: process.env.S3_PUBLIC_BUCKET }),
    { abortSignal: AbortSignal.timeout(12000) },
  );
  console.log(`${step}: OK`);
  step = "PUT temporal";
  attemptedPut = true;
  await client.send(
    new PutObjectCommand({
      ...params,
      Body: "mappindo-r2-connectivity",
      ContentType: "text/plain",
    }),
    { abortSignal: AbortSignal.timeout(12000) },
  );
  console.log(`${step}: OK`);
  step = "HEAD temporal";
  const result = await client.send(new HeadObjectCommand(params), {
    abortSignal: AbortSignal.timeout(12000),
  });
  if (result.ContentLength !== 24)
    throw Object.assign(new Error(), { code: "SIZE_MISMATCH" });
  console.log(`${step}: OK`);
} catch (error) {
  console.error(
    JSON.stringify({
      step,
      error: error.code || error.name,
      cause: error.cause?.code,
      status: error.$metadata?.httpStatusCode,
    }),
  );
  process.exitCode = 1;
} finally {
  if (attemptedPut) {
    try {
      await client.send(new DeleteObjectCommand(params), {
        abortSignal: AbortSignal.timeout(12000),
      });
      console.log("DELETE temporal: OK");
    } catch (error) {
      console.error(
        JSON.stringify({
          step: "DELETE temporal",
          error: error.code || error.name,
          status: error.$metadata?.httpStatusCode,
        }),
      );
      process.exitCode = 1;
    }
  }
  client.destroy();
}
