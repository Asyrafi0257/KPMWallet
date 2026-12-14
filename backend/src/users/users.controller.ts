
import {
  Controller,
  Get,
  Put,
  Patch,
  Param,
  Body,
  UseGuards,
  Req,
  ForbiddenException,
  BadRequestException,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { resolve } from 'path';
import { randomUUID } from 'crypto';
import { mkdirSync } from 'fs';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Request } from 'express';

import { UsersService } from './users.service';
import { UpdateUserProfileDto } from './users.service';

const diskStorage = (require('multer') as { diskStorage: (options: any) => any }).diskStorage;
type UploadedImage = { mimetype: string };

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async getMyProfile(@Req() req: Request & { user: { userId: number } }) {
    return this.usersService.getUserProfile(req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Put('me')
  async updateMyProfile(
    @Body() dto: UpdateUserProfileDto,
    @Req() req: Request & { user: { userId: number } },
  ) {
    return this.usersService.updateUserProfile(req.user.userId, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me/notification-preferences')
  getMyNotificationPreferences(@Req() req: Request & { user: { userId: number; role: string } }) {
    if (req.user.role !== 'Vendor') throw new ForbiddenException('Notification preferences are only available to vendors');
    return this.usersService.getNotificationPreferences(req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Put('me/notification-preferences')
  updateMyNotificationPreferences(
    @Body() body: { preferences: Record<string, boolean> },
    @Req() req: Request & { user: { userId: number; role: string } },
  ) {
    if (req.user.role !== 'Vendor') throw new ForbiddenException('Notification preferences are only available to vendors');
    return this.usersService.updateNotificationPreferences(req.user.userId, body.preferences);
  }

  @UseGuards(JwtAuthGuard)
  @Post('me/profile-image')
  @UseInterceptors(FileInterceptor('image', {
    storage: diskStorage({
      destination: (
        _req: Request,
        _file: UploadedImage,
        callback: (error: Error | null, destination: string) => void,
      ) => {
        const directory = resolve(process.cwd(), 'uploads', 'profile-images');
        mkdirSync(directory, { recursive: true });
        callback(null, directory);
      },
      filename: (
        _req: Request,
        file: UploadedImage,
        callback: (error: Error | null, filename: string) => void,
      ) => {
        const extensions: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
        callback(null, `${randomUUID()}${extensions[file.mimetype] ?? '.img'}`);
      },
    }),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (
      _req: Request,
      file: UploadedImage,
      callback: (error: Error | null, acceptFile: boolean) => void,
    ) => {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
        return callback(new BadRequestException('Only JPG, PNG, and WebP images are allowed'), false);
      }
      callback(null, true);
    },
  }))
  async uploadProfileImage(
    @UploadedFile() file: { filename: string } | undefined,
    @Req() req: Request & { user: { userId: number } },
  ) {
    if (!file) throw new BadRequestException('A valid profile image is required');
    return this.usersService.updateProfileImage(req.user.userId, `/uploads/profile-images/${file.filename}`);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('me/change-password')
  async changeMyPassword(
    @Body() body: { newPassword: string },
    @Req() req: Request & { user: { userId: number } },
  ) {
    return this.usersService.changePassword(req.user.userId, body.newPassword);
  }

  // GET USER PROFILE
  @UseGuards(JwtAuthGuard)
  @Get(':id')
  async getUserProfile(@Param('id') id: string, @Req() req: Request & { user: { userId: number } }) {
    if (Number(id) !== req.user.userId) throw new ForbiddenException();
    return this.usersService.getUserProfile(Number(id));
  }

  // UPDATE USER PROFILE
  @UseGuards(JwtAuthGuard)
  @Put(':id')
  async updateUserProfile(
    @Param('id') id: string,
    @Body() dto: UpdateUserProfileDto,
    @Req() req: Request & { user: { userId: number } },
  ) {
    if (Number(id) !== req.user.userId) throw new ForbiddenException();
    return this.usersService.updateUserProfile(
      Number(id),
      dto,
    );
  }

  // CHANGE PASSWORD WITHOUT OLD PASSWORD
  @UseGuards(JwtAuthGuard)
  @Patch(':id/change-password')
  async changePassword(
    @Param('id') id: string,
    @Body() body: { newPassword: string },
    @Req() req: Request & { user: { userId: number } },
  ) {
    if (Number(id) !== req.user.userId) throw new ForbiddenException();
    return this.usersService.changePassword(
      Number(id),
      body.newPassword,
    );
  }
}

