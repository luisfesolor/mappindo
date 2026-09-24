export type FinalizedAsset = {
  objectKey: string | null;
  completedAt: Date | null;
};

// A completed UploadIntent is a receipt, not a live media reference.
export function unreferencedFinalizedKeys(
  intents: FinalizedAsset[],
  liveKeys: ReadonlySet<string>,
  olderThan: Date,
) {
  return intents.flatMap((intent) =>
    intent.objectKey &&
    intent.completedAt &&
    intent.completedAt.getTime() < olderThan.getTime() &&
    !liveKeys.has(intent.objectKey)
      ? [intent.objectKey]
      : [],
  );
}
