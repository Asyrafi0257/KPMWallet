import { Injectable, BadRequestException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../users/user.entity';
import { Student } from '../users/student.entity';
import { Vendor } from '../users/vendor.entity';
import { EmailService } from '../email/email.service';
import { OtpVerification } from "../auth/otp-verification.entity";
import * as bcrypt from 'bcrypt';
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { randomInt } from 'node:crypto';


@Injectable()
export class AuthService {
  private assertSupportedRole(role: string): void {
    if (role !== 'Student' && role !== 'Vendor') {
      throw new BadRequestException('Role must be Student or Vendor');
    }
  }

  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,

    @InjectRepository(OtpVerification)
    private otpRepository: Repository<OtpVerification>,

    private emailService: EmailService,

     private readonly jwtService: JwtService,
    @InjectRepository(Student) private readonly studentRepository: Repository<Student>,
    @InjectRepository(Vendor) private readonly vendorRepository: Repository<Vendor>,
    private readonly dataSource: DataSource,
  ) {}

  async checkLogin(nric: string, role: string) {
    this.assertSupportedRole(role);
    const user = await this.userRepository.findOne({ where: { nric: nric?.trim() } });

    if (!user) {
      return { success: false, canRegister: true, message: 'NRIC and Role not found' };
    }

  if (user.role !== role) {
    return {
      success: false,
      canRegister: false,
      message: 'This NRIC is already registered. Please sign in using the registered account.',
    };
  }

  return {
    success: true,
    role: user.role,
  };
  }

  async sendRegistrationCode(email: string) {
    const normalizedEmail = email?.trim();
    if (!normalizedEmail) throw new BadRequestException('Email is required');
    const existingUser = await this.userRepository
      .createQueryBuilder('user')
      .where('LOWER(user.email) = LOWER(:email)', { email: normalizedEmail })
      .getOne();

    if (existingUser) {
      throw new BadRequestException('Email is already registered');
    }

    const code = randomInt(100000, 1000000).toString();
    await this.emailService.sendRegistrationCode(
      normalizedEmail,
      code,
    );

    return {
      message: 'Registration code sent successfully',
    };
  }

  async createPassword(
    nric: string,
    email: string,
    role: string,
    password: string,
  ) {
    this.assertSupportedRole(role);
    const normalizedNric = nric?.trim();
    const normalizedEmail = email?.trim();
    if (!normalizedNric || !normalizedEmail || !password) {
      throw new BadRequestException('NRIC, email, and password are required');
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    try {
      await this.dataSource.transaction(async (manager) => {
        const existingNric = await manager.getRepository(User).findOne({ where: { nric: normalizedNric } });
        if (existingNric) throw new ConflictException('NRIC is already registered');

        const existingEmail = await manager.getRepository(User)
          .createQueryBuilder('user')
          .where('LOWER(user.email) = LOWER(:email)', { email: normalizedEmail })
          .getOne();
        if (existingEmail) throw new ConflictException('Email is already registered');

        const user = await manager.getRepository(User).save(manager.getRepository(User).create({
          nric: normalizedNric,
          email: normalizedEmail,
          role,
          password: hashedPassword,
        }));

        if (role === 'Student') {
          await manager.getRepository(Student).save(manager.getRepository(Student).create({ user }));
        } else {
          await manager.getRepository(Vendor).save(manager.getRepository(Vendor).create({ user }));
        }

      });
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      const databaseError = error as { code?: string; errno?: number };
      if (databaseError.code === 'ER_DUP_ENTRY' || databaseError.errno === 1062) {
        throw new ConflictException('NRIC or email is already registered');
      }
      throw error;
    }

    return { success: true, message: 'Account created successfully' };
  }
  
async login(nric: string, role: string, password: string) {
  this.assertSupportedRole(role);
  const user = await this.userRepository.findOne({
    where: { nric, role },
  });

  if (!user) {
    throw new UnauthorizedException(
      'Invalid NRIC, role, or password',
    );
  }

  const isMatch = await bcrypt.compare(
    password,
    user.password,
  );

  if (!isMatch) {
    throw new UnauthorizedException(
      'Invalid NRIC, role, or password',
    );
  }

  // Generate JWT payload
  const payload = {
    sub: user.user_id,
    role: user.role,
  };

  // Sign JWT token
  const accessToken = await this.jwtService.signAsync(
    payload,
  );

  const profile = user.role === 'Student'
    ? await this.studentRepository.findOne({ where: { user: { user_id: user.user_id } } })
    : await this.vendorRepository.findOne({ where: { user: { user_id: user.user_id } } });

  // Return token and safe user information
  return {
    success: true,
    message: 'Login successful',
    access_token: accessToken,
    token_type: 'Bearer',
    expires_in: 3600,
    user: {
      user_id: user.user_id,
      nric: user.nric,
      email: user.email,
      role: user.role,
      username: profile?.username ?? null,
    },
  };
}

  async vendorLogin(email: string, password: string) {
    if (!email?.trim() || !password) {
      throw new UnauthorizedException('Emel atau kata laluan tidak sah');
    }

    const user = await this.userRepository
      .createQueryBuilder('user')
      .where('LOWER(user.email) = LOWER(:email)', { email: email.trim() })
      .andWhere('user.role = :role', { role: 'Vendor' })
      .getOne();

    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw new UnauthorizedException('Emel atau kata laluan tidak sah');
    }

    const profile = await this.vendorRepository.findOne({
      where: { user: { user_id: user.user_id } },
    });

    const accessToken = await this.jwtService.signAsync({
      sub: user.user_id,
      role: user.role,
    });

    return {
      success: true,
      message: 'Login successful',
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: 3600,
      user: {
        user_id: user.user_id,
        email: user.email,
        role: user.role,
        username: profile?.username ?? null,
        vendor_name: profile?.vendor_name ?? null,
      },
    };
  }


  

async forgotPassword(
  nric: string,
  role: string,
  email: string,
) {
  this.assertSupportedRole(role);
  // 1. Semak akaun user
  const user = await this.userRepository.findOne({
    where: role === 'Vendor' ? { role, email } : { nric, role, email },
  });

  if (!user) {
    return {
      success: false,
      message: 'NRIC, role, or email does not match',
    };
  }

  // 2. Batalkan semua OTP reset password lama yang belum digunakan
  const oldOtpRecords = await this.otpRepository.find({
    where: {
      user: { user_id: user.user_id },
      purpose: 'RESET_PASSWORD',
      used: false,
    },
  });

  for (const record of oldOtpRecords) {
    record.used = true;
  }

  if (oldOtpRecords.length > 0) {
    await this.otpRepository.save(oldOtpRecords);
  }

  // 3. Generate OTP baharu, 6 digit
  const otp = Math.floor(
    100000 + Math.random() * 900000,
  ).toString();

  // 4. Hash OTP sebelum simpan ke database
  const otpHash = await bcrypt.hash(otp, 10);

  const otpRecord = this.otpRepository.create({
    user,
    otp_hash: otpHash,
    purpose: 'RESET_PASSWORD',
    expires_at: new Date(Date.now() + 5 * 60 * 1000),
    verified: false,
    used: false,
  });

  await this.otpRepository.save(otpRecord);

  // 5. Hantar OTP baharu ke email
  await this.emailService.sendPasswordResetOtp(
    email,
    otp,
  );

  // 6. Return response kepada frontend
  return {
    success: true,
    message: 'OTP sent successfully',
  };
}



async verifyResetOtp(
  nric: string,
  role: string,
  email: string,
  otp: string,
) {
  this.assertSupportedRole(role);
  // 1. Cari user berdasarkan maklumat akaun
  const user = await this.userRepository.findOne({
    where: role === 'Vendor' ? { role, email } : { nric, role, email },
  });

  if (!user) {
    throw new BadRequestException(
      'Invalid account details',
    );
  }

  // 2. Cari OTP yang belum digunakan
  const otpRecord = await this.otpRepository.findOne({
    where: {
      user: { user_id: user.user_id },
      purpose: 'RESET_PASSWORD',
      verified: false,
      used: false,
    },
    order: {
      expires_at: 'DESC',
    },
  });

  if (!otpRecord) {
    throw new BadRequestException(
      'OTP not found or already used',
    );
  }

  // 3. Semak sama ada OTP sudah expired
  if (!otpRecord.expires_at || otpRecord.expires_at.getTime() <= Date.now()) {
    throw new BadRequestException(
      'OTP has expired. Please request a new OTP.',
    );
  }

  // 4. Bandingkan OTP dengan hash dalam database
  const isOtpValid = await bcrypt.compare(
    otp,
    otpRecord.otp_hash,
  );

  if (!isOtpValid) {
    throw new BadRequestException(
      'Incorrect OTP',
    );
  }

  // 5. Tandakan OTP sebagai verified
  otpRecord.verified = true;

  await this.otpRepository.save(otpRecord);

  // 6. Beritahu frontend bahawa OTP berjaya disahkan
  return {
    success: true,
    message: 'OTP verified successfully',
  };
}


async resetPassword(
  nric: string,
  role: string,
  email: string,
  otp: string,
  newPassword: string,
) {
  this.assertSupportedRole(role);
  // 1. Cari akaun user
  const user = await this.userRepository.findOne({
    where: role === 'Vendor' ? { role, email } : { nric, role, email },
  });

  if (!user) {
    throw new BadRequestException(
      'Invalid account details',
    );
  }

  // 2. Cari OTP yang sudah verified tetapi belum digunakan
  const otpRecord = await this.otpRepository.findOne({
    where: {
      user: { user_id: user.user_id },
      purpose: 'RESET_PASSWORD',
      verified: true,
      used: false,
    },
    order: {
      expires_at: 'DESC',
    },
  });

  if (!otpRecord) {
    throw new BadRequestException(
      'Please verify your OTP first',
    );
  }

  // 3. Semak tempoh sah OTP
  if (!otpRecord.expires_at || otpRecord.expires_at.getTime() <= Date.now()) {
    throw new BadRequestException(
      'Verification expired. Please request a new OTP.',
    );
  }

  // 4. Pastikan OTP yang dihantar sepadan
  const isOtpValid = await bcrypt.compare(
    otp,
    otpRecord.otp_hash,
  );

  if (!isOtpValid) {
    throw new BadRequestException(
      'Invalid verification code',
    );
  }

  // 5. Hash password baharu
  const hashedPassword = await bcrypt.hash(
    newPassword,
    10,
  );

  user.password = hashedPassword;

  await this.userRepository.save(user);

  // 6. Tandakan OTP sebagai sudah digunakan
  otpRecord.used = true;

  await this.otpRepository.save(otpRecord);

  return {
    success: true,
    message: 'Password reset successfully',
  };
}



}
