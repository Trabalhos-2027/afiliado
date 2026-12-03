-- Cadastro de creator por indicação e aceite de termos, afiliação e LGPD.
ALTER TABLE creator_profiles ADD COLUMN IF NOT EXISTS phone VARCHAR(20);
ALTER TABLE creator_profiles ADD COLUMN IF NOT EXISTS cpf VARCHAR(11);
ALTER TABLE creator_profiles ADD COLUMN IF NOT EXISTS "pixKey" VARCHAR(120);
ALTER TABLE creator_profiles ADD COLUMN IF NOT EXISTS "contactEmail" VARCHAR(320);
ALTER TABLE creator_profiles ADD COLUMN IF NOT EXISTS "referredByUserId" INTEGER REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE creator_profiles ADD COLUMN IF NOT EXISTS "acceptedTermsAt" TIMESTAMPTZ;
ALTER TABLE creator_profiles ADD COLUMN IF NOT EXISTS "acceptedAffiliateAt" TIMESTAMPTZ;
ALTER TABLE creator_profiles ADD COLUMN IF NOT EXISTS "acceptedLgpdAt" TIMESTAMPTZ;
