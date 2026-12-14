
import {
  Injectable,
  InternalServerErrorException,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { Transporter } from 'nodemailer';

@Injectable()
export class EmailService implements OnModuleInit {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor(private readonly configService: ConfigService) {
    const host = this.configService.get<string>('SMTP_HOST');
    const port = Number(
      this.configService.get<string>('SMTP_PORT') ?? 587,
    );
    const user = this.configService.get<string>('SMTP_USER');
    const pass = this.configService.get<string>('SMTP_PASS');
    const secure =
      this.configService.get<string>('SMTP_SECURE') === 'true';

    if (!host || !user || !pass || !port) {
      throw new Error('SMTP configuration is incomplete');
    }

    this.from =
      this.configService.get<string>('SMTP_FROM') ?? user;

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 30000,
    });
  }

  async onModuleInit() {
    try {
      await this.transporter.verify();
      this.logger.log('SMTP connection verified successfully');
    } catch (error) {
      this.logger.error(
        'SMTP verification failed',
        error instanceof Error ? error.message : undefined,
      );
    }
  }

  async sendRegistrationCode(email: string, code: string) {
    return this.send(
      email,
      'KPMWallet Registration Code',
      `<h2>KPMWallet</h2>
       <p>Your registration code is:</p>
       <h1>${code}</h1>
       <p>Keep this code for your records.</p>`,
    );
  }

  async sendPasswordResetOtp(email: string, otp: string) {
    return this.send(
      email,
      'KPMWallet - Password Reset OTP',
      `<div style="font-family: Arial, sans-serif; color: #333;">
        <h2>KPMWallet</h2>
        <p>You requested to reset your password.</p>
        <h1 style="letter-spacing: 8px; color: #4F46E5;">
          ${otp}
        </h1>
        <p>This OTP expires in 5 minutes.</p>
        <p>If you did not request this, ignore this email.</p>
       </div>`,
    );
  }

  private async send(
    to: string,
    subject: string,
    html: string,
  ) {
    try {
      return await this.transporter.sendMail({
        from: `"KPMWallet" <${this.from}>`,
        to,
        subject,
        html,
      });
    } catch (error) {
      const smtpError = error as {
        code?: string;
        responseCode?: number;
      };

      this.logger.error('Email sending failed', {
        code: smtpError.code,
        responseCode: smtpError.responseCode,
      });

      throw new InternalServerErrorException(
        'Unable to send email. Please try again later.',
      );
    }
  }
}
