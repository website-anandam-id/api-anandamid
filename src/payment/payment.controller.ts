import {
  Controller,
  Post,
  Body,
  Req,
  HttpException,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { PaymentService } from './payment.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { JwtUserGuard } from '../user/guards/jwt-user.guard';

@ApiTags('Payment')
@Controller('payment')
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @UseGuards(JwtUserGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('create-transaction')
  @ApiOperation({
    summary: 'Create Midtrans transaction',
    description:
      'Generate a Snap payment token for the given order. The amount is ALWAYS read from the order total in the database — client-supplied grossAmount is ignored (anti price-tampering).',
  })
  @ApiBody({ type: CreateTransactionDto })
  @ApiResponse({ status: 200, description: 'Transaction token created successfully' })
  @ApiResponse({ status: 400, description: 'orderId is required / order cannot be paid' })
  @ApiResponse({ status: 500, description: 'Midtrans API error' })
  async createTransaction(@Req() req: any, @Body() body: any) {
    if (!body?.orderId) {
      throw new HttpException(
        'orderId wajib diisi',
        HttpStatus.BAD_REQUEST,
      );
    }
    try {
      const result = await this.paymentService.createTransactionForOrder(
        body.orderId,
        req.user.id,
        body.customerDetails,
      );
      return {
        statusCode: HttpStatus.OK,
        message: 'Transaction token created successfully',
        data: result,
      };
    } catch (error: any) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Post('webhook')
  @ApiOperation({ summary: 'Midtrans webhook', description: 'Receive payment notifications from Midtrans. Used internally by Midtrans; no auth required.' })
  @ApiResponse({ status: 200, description: 'OK — notification acknowledged' })
  @ApiResponse({ status: 500, description: 'Failed to process notification' })
  async handleWebhook(@Body() body: any) {
    try {
      await this.paymentService.handleNotification(body);
      // Midtrans requires a 200 OK response to acknowledge receipt
      return { statusCode: HttpStatus.OK, message: 'OK' };
    } catch (error: any) {
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
}
