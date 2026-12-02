-- Email verification was removed from the account lifecycle.
-- Keep verification_status on users: it is the admin approval state.
DROP TABLE IF EXISTS "email_verification_tokens";
