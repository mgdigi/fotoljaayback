import jwt from 'jsonwebtoken';

interface JwtPayload {
  userId: string;
  email: string;
  role: string;
}

export class JwtUtil {
  private static secret = process.env.JWT_SECRET || 'fallback-secret';

  static generate(payload: JwtPayload): string {
    return jwt.sign(payload, this.secret, { expiresIn: '7d' });
  }

  
  static verify(token: string): JwtPayload {
    return jwt.verify(token, this.secret) as JwtPayload;
  }

  
  static extractToken(authHeader: string | undefined): string | null {
    if (!authHeader || authHeader.indexOf('Bearer ') !== 0) {
      return null;
    }
    return authHeader.substring(7);
  }
}