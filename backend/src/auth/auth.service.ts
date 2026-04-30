import {
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { Model } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { UserRecord, UserDocument } from './schemas/user.schema';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

export interface JwtPayload {
  sub: string;
  email: string;
  displayName: string;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(UserRecord.name)
    private readonly userModel: Model<UserDocument>,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const exists = await this.userModel.findOne({ email: dto.email.toLowerCase() });
    if (exists) throw new ConflictException('Email already registered');

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.userModel.create({
      email: dto.email.toLowerCase(),
      displayName: dto.displayName,
      passwordHash,
    });

    return this.buildResponse(user);
  }

  async login(dto: LoginDto) {
    const user = await this.userModel.findOne({ email: dto.email.toLowerCase() });
    if (!user) throw new UnauthorizedException('Invalid email or password');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid email or password');

    return this.buildResponse(user);
  }

  async findById(id: string) {
    return this.userModel.findById(id).lean();
  }

  private buildResponse(user: UserDocument) {
    const payload: JwtPayload = {
      sub: (user._id as any).toString(),
      email: user.email,
      displayName: user.displayName,
    };
    return {
      token: this.jwtService.sign(payload),
      user: {
        id: payload.sub,
        email: user.email,
        displayName: user.displayName,
      },
    };
  }
}
