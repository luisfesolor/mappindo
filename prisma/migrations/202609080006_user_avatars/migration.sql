ALTER TABLE "User" ADD COLUMN "avatarPresetId" TEXT NOT NULL DEFAULT ('avatar_' || lpad((floor(random()*10)::int+1)::text,2,'0')),
 ADD COLUMN "avatarMode" TEXT NOT NULL DEFAULT 'PRESET', ADD COLUMN "photoKey" TEXT;
ALTER TABLE "User" ADD CONSTRAINT "User_avatarPresetId_check" CHECK ("avatarPresetId" IN ('avatar_01','avatar_02','avatar_03','avatar_04','avatar_05','avatar_06','avatar_07','avatar_08','avatar_09','avatar_10')),
 ADD CONSTRAINT "User_avatarMode_check" CHECK ("avatarMode" IN ('PRESET','CUSTOM'));
UPDATE "User" u SET "photoKey"=p."photoKey", image=COALESCE(NULLIF(p."photoUrl",''),u.image), "avatarMode"='CUSTOM'
 FROM "ProviderProfile" p WHERE p."userId"=u.id AND (p."photoKey" IS NOT NULL OR p."photoUrl"<>'');
UPDATE "User" SET "avatarMode"='CUSTOM' WHERE image IS NOT NULL AND image<>'';
