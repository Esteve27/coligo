const jwtAccessSecret = process.env.JWT_ACCESS_SECRET;

if (!jwtAccessSecret) {
  throw new Error('JWT_ACCESS_SECRET environment variable is required');
}

export const JWT_ACCESS_SECRET = jwtAccessSecret;