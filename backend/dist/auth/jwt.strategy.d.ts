import { Strategy } from 'passport-jwt';
import { AuthService, JwtPayload } from './auth.service';
export declare const JWT_SECRET: string;
declare const JwtStrategy_base: new (...args: any[]) => Strategy;
export declare class JwtStrategy extends JwtStrategy_base {
    private readonly authService;
    constructor(authService: AuthService);
    validate(payload: JwtPayload): Promise<{
        id: string;
        email: string;
        displayName: string;
    }>;
}
export {};
