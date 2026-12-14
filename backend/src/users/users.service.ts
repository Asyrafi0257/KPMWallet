import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from './user.entity';
import { Parent } from './parent.entity';
import { School } from './school.entity';
import { Student } from './student.entity';
import { Vendor } from './vendor.entity';

export class UpdateUserProfileDto {
  email?: string;
  username?: string;
  nric?: string;
  address?: string;
  date_of_birth?: string | null;
  gender?: string;
  nationality?: string;
  class_name?: string;
  mother_full_name?: string;
  mother_identification_number?: string;
  mother_phone_number?: string;
  mother_email?: string;
  mother_occupation?: string;
  father_full_name?: string;
  father_identification_number?: string;
  father_phone_number?: string;
  father_email?: string;
  father_occupation?: string;
  guardian_full_name?: string;
  guardian_relationship?: string;
  guardian_phone_number?: string;
  guardian_email?: string;
  school_name?: string;
  school_address?: string;
  vendor_name?: string;
  phone_number?: string;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    @InjectRepository(Student) private readonly studentRepository: Repository<Student>,
    @InjectRepository(Vendor) private readonly vendorRepository: Repository<Vendor>,
    @InjectRepository(Parent) private readonly parentRepository: Repository<Parent>,
    @InjectRepository(School) private readonly schoolRepository: Repository<School>,
  ) {}

  private readonly defaultNotificationPreferences = {
    pendingVerifications: true,
    helpCentreTickets: true,
    flaggedWithdrawals: true,
    bapDistributionCompletion: true,
  };

  async getNotificationPreferences(userId: number) {
    const vendor = await this.vendorRepository.findOne({ where: { user: { user_id: userId } } });
    if (!vendor) throw new NotFoundException('Vendor profile not found');
    return { preferences: { ...this.defaultNotificationPreferences, ...(vendor.notification_preferences ?? {}) } };
  }

  async updateNotificationPreferences(userId: number, preferences: Record<string, boolean>) {
    const keys = Object.keys(this.defaultNotificationPreferences);
    if (!preferences || typeof preferences !== 'object' || Array.isArray(preferences)
      || keys.some((key) => typeof preferences[key] !== 'boolean')) {
      throw new BadRequestException('All notification preferences must be boolean values');
    }
    const vendor = await this.vendorRepository.findOne({ where: { user: { user_id: userId } } });
    if (!vendor) throw new NotFoundException('Vendor profile not found');
    vendor.notification_preferences = Object.fromEntries(keys.map((key) => [key, preferences[key]]));
    await this.vendorRepository.save(vendor);
    return { preferences: vendor.notification_preferences };
  }

  async getUserProfile(userId: number) {
    const user = await this.userRepository.findOne({ where: { user_id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const [student, foundVendor] = await Promise.all([
      this.studentRepository.findOne({ where: { user: { user_id: userId } } }),
      this.vendorRepository.findOne({ where: { user: { user_id: userId } } }),
    ]);
    let vendor = foundVendor;
    if (user.role === 'Vendor') {
      if (!vendor) vendor = this.vendorRepository.create({ user, email: user.email });
      else if (!vendor.email) vendor.email = user.email;
      if (!vendor.vendor_id || !foundVendor?.email) await this.vendorRepository.save(vendor);
    }
    let parent: Parent | null = null;
    let school: School | null = null;
    if (student) {
      [parent, school] = await Promise.all([
        this.parentRepository.findOne({ where: { student: { student_id: student.student_id } } }),
        this.schoolRepository.findOne({ where: { student: { student_id: student.student_id } } }),
      ]);
    }

    const { password: _password, ...safeUser } = user;
    return {
      ...safeUser,
      ...(student ?? {}),
      ...(vendor ?? {}),
      ...(parent ? this.parentDetails(parent) : {}),
      ...(school ? { school_name: school.school_name, school_address: school.school_address } : {}),
      user_id: user.user_id,
      role: user.role,
    };
  }

  private parentDetails(parent: Parent) {
    const { parent_id: _id, student: _student, ...details } = parent;
    return details;
  }

  async updateUserProfile(userId: number, dto: UpdateUserProfileDto) {
    const user = await this.userRepository.findOne({ where: { user_id: userId } });
    if (!user) throw new NotFoundException('User not found');

    if (dto.email && dto.email !== user.email) {
      const existing = await this.userRepository.findOne({ where: { email: dto.email, user_id: Not(userId) } });
      if (existing) throw new ConflictException('Email is already in use');
      user.email = dto.email;
    }
    if (dto.nric && dto.nric !== user.nric) {
      const existing = await this.userRepository.findOne({ where: { nric: dto.nric, user_id: Not(userId) } });
      if (existing) throw new ConflictException('NRIC is already in use');
      user.nric = dto.nric;
    }

    if (user.role === 'Student') {
      const student = await this.studentRepository.findOne({ where: { user: { user_id: userId } } });
      if (!student) throw new BadRequestException('Student profile is missing');
      for (const field of ['username', 'address', 'date_of_birth', 'gender', 'nationality', 'class_name'] as const) {
        if (dto[field] !== undefined) (student as any)[field] = dto[field];
      }
      await this.studentRepository.save(student);

      const parentFields: (keyof UpdateUserProfileDto)[] = [
        'mother_full_name', 'mother_identification_number', 'mother_phone_number', 'mother_email', 'mother_occupation',
        'father_full_name', 'father_identification_number', 'father_phone_number', 'father_email', 'father_occupation',
        'guardian_full_name', 'guardian_relationship', 'guardian_phone_number', 'guardian_email',
      ];
      if (parentFields.some((field) => dto[field] !== undefined)) {
        let parent = await this.parentRepository.findOne({ where: { student: { student_id: student.student_id } } });
        if (!parent) parent = this.parentRepository.create({ student });
        for (const field of parentFields) if (dto[field] !== undefined) (parent as any)[field] = dto[field];
        await this.parentRepository.save(parent);
      }
      if (dto.school_name !== undefined || dto.school_address !== undefined) {
        let school = await this.schoolRepository.findOne({ where: { student: { student_id: student.student_id } } });
        if (!school) school = this.schoolRepository.create({ student });
        if (dto.school_name !== undefined) school.school_name = dto.school_name;
        if (dto.school_address !== undefined) school.school_address = dto.school_address;
        await this.schoolRepository.save(school);
      }
    } else if (user.role === 'Vendor') {
      // Older accounts may not have a vendor row yet; create it on first save.
      const vendor = await this.vendorRepository.findOne({ where: { user: { user_id: userId } } })
        ?? this.vendorRepository.create({ user });
      if (dto.username !== undefined) vendor.username = dto.username;
      if (dto.vendor_name !== undefined) vendor.vendor_name = dto.vendor_name;
      if (dto.email !== undefined) vendor.email = user.email;
      if (dto.phone_number !== undefined) vendor.phone_number = dto.phone_number.trim() || null;
      if (dto.school_name !== undefined) vendor.school_name = dto.school_name.trim() || null;
      await this.vendorRepository.save(vendor);
    }

    await this.userRepository.save(user);
    return { message: 'Profile updated successfully', user: await this.getUserProfile(userId) };
  }

  async updateProfileImage(userId: number, profileImageUrl: string) {
    const user = await this.userRepository.findOne({ where: { user_id: userId } });
    if (!user) throw new NotFoundException('User not found');
    if (user.role === 'Student') {
      const student = await this.studentRepository.findOne({ where: { user: { user_id: userId } } });
      if (!student) throw new BadRequestException('Student profile is missing');
      student.profile_image_url = profileImageUrl;
      await this.studentRepository.save(student);
    } else if (user.role === 'Vendor') {
      const vendor = await this.vendorRepository.findOne({ where: { user: { user_id: userId } } })
        ?? this.vendorRepository.create({ user });
      vendor.profile_image_url = profileImageUrl;
      await this.vendorRepository.save(vendor);
    } else {
      throw new BadRequestException('Profile images are only supported for students and vendors');
    }
    return { profile_image_url: profileImageUrl };
  }

  async changePassword(userId: number, newPassword: string) {
    if (typeof newPassword !== 'string' || newPassword.trim().length === 0) throw new BadRequestException('New password is required');
    if (newPassword.length < 8) throw new BadRequestException('Password must be at least 8 characters');
    const user = await this.userRepository.findOne({ where: { user_id: userId } });
    if (!user) throw new NotFoundException('User not found');
    user.password = await bcrypt.hash(newPassword, 10);
    await this.userRepository.save(user);
    return { message: 'Password changed successfully' };
  }
}
