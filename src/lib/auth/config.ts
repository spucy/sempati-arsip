const MIN_SESSION_SECRET_LENGTH = 64;

export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret || secret.length < MIN_SESSION_SECRET_LENGTH) {
    throw new Error(`SESSION_SECRET must be configured with at least ${MIN_SESSION_SECRET_LENGTH} characters.`);
  }
  return secret;
}
