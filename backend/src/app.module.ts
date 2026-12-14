import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { ShiftModule } from './shift/shift.module';
import { TransactionModule } from './transaction/transaction.module';
import { ItemsModule } from './items/items.module';
import { SettlementModule } from './settlement/settlement.module';

const isProduction = process.env.NODE_ENV === 'production';
const databaseConfig = {
  host: process.env.DB_HOST ?? (isProduction ? '' : 'localhost'),
  username: process.env.DB_USER ?? (isProduction ? '' : 'root'),
  password: process.env.DB_PASSWORD ?? (isProduction ? '' : '1234'),
  database: process.env.DB_NAME ?? (isProduction ? '' : 'kpmwallet'),
};

if (isProduction && Object.values(databaseConfig).some((value) => value.length === 0)) {
  throw new Error('DB_HOST, DB_USER, DB_PASSWORD, and DB_NAME must be set in production');
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    
    TypeOrmModule.forRoot({
      type: 'mysql',
      host: databaseConfig.host,
      port: Number(process.env.DB_PORT ?? 3306),
      username: databaseConfig.username,
      password: databaseConfig.password,
      database: databaseConfig.database,
      extra: { connectionLimit: Number(process.env.DB_POOL_SIZE ?? 10) },
      autoLoadEntities: true,
      synchronize: !isProduction && process.env.DB_SYNCHRONIZE !== 'false',
    }),
    AuthModule, 
    UsersModule, 
    ShiftModule, 
    TransactionModule,
    ItemsModule,
    SettlementModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
