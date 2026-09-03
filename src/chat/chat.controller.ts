import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';

import { ChatService } from './chat.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { ChatGateway } from './chat.gateway';
import { JwtAuthenticatedGuard } from '../auth/guards/jwt.guards';

// Hanya izinkan JPG, PNG, PDF — mimetype DAN ekstensi harus cocok
const ALLOWED_MIMETYPES = ['image/jpeg', 'image/png', 'application/pdf'];
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.pdf'];

// Filter file untuk multer
const fileFilter = (
  req: any,
  file: Express.Multer.File,
  cb: (error: any, accept: boolean) => void,
) => {
  const ext = extname(file.originalname).toLowerCase();
  if (
    !ALLOWED_MIMETYPES.includes(file.mimetype) ||
    !ALLOWED_EXTENSIONS.includes(ext)
  ) {
    return cb(
      new BadRequestException(
        'Hanya file JPG, PNG, dan PDF yang diperbolehkan',
      ),
      false,
    );
  }
  cb(null, true);
};

// Konfigurasi upload
const chatMediaStorage = diskStorage({
  destination: './uploads/chat-media',
  filename: (req, file, cb) => {
    const uniqueName =
      Date.now() +
      '-' +
      Math.round(Math.random() * 1e9) +
      extname(file.originalname);

    cb(null, uniqueName);
  },
});

// Multer options dengan filter
const chatMediaUpload = {
  storage: chatMediaStorage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
};

@Controller('chat')
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly chatGateway: ChatGateway, // 🔥 Inject Gateway di sini
  ) {}

  // 🔒 Semua endpoint chat butuh JWT valid (buyer ATAU admin).
  // Owner/role check dilakukan di ChatService (req.user tidak bisa dipalsukan).

  @UseGuards(JwtAuthenticatedGuard)
  @Post('room')
  getOrCreateRoom(@Body('buyer_id') buyerId: string, @Req() req: any) {
    return this.chatService.getOrCreateRoom(buyerId, req.user);
  }

  @UseGuards(JwtAuthenticatedGuard)
  @Get('rooms')
  findAllRooms(@Req() req: any) {
    return this.chatService.findAllRooms(req.user);
  }

  @UseGuards(JwtAuthenticatedGuard)
  @Get('room/:roomId/messages')
  getMessages(
    @Req() req: any,
    @Param('roomId') roomId: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const take = limit ? parseInt(limit, 10) : 20;
    return this.chatService.getMessagesForUser(roomId, req.user, cursor, take);
  }

  @UseGuards(JwtAuthenticatedGuard)
  @Patch('room/:roomId/read/admin')
  markAsReadAdmin(@Req() req: any, @Param('roomId') roomId: string) {
    return this.chatService.markRoomAsReadAdmin(roomId, req.user);
  }

  @UseGuards(JwtAuthenticatedGuard)
  @Patch('room/:roomId/read/buyer')
  markAsReadBuyer(@Req() req: any, @Param('roomId') roomId: string) {
    return this.chatService.markRoomAsReadBuyer(roomId, req.user);
  }

  // 🔥 Fungsi sendMessage HANYA SATU dan sudah dilengkapi Gateway
  @UseGuards(JwtAuthenticatedGuard)
  @Post('message')
  @UseInterceptors(FileInterceptor('media', chatMediaUpload))
  async sendMessage(
    @Req() req: any,
    @Body() dto: CreateMessageDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const mediaUrl = file ? `/uploads/chat-media/${file.filename}` : null;

    // 1. Simpan ke PostgreSQL — sender_id diambil dari token, bukan dari body
    const savedMessage = await this.chatService.saveMessage(dto, mediaUrl, req.user);

    // 2. Broadcast secara Real-Time via WebSocket
    this.chatGateway.broadcastNewMessage(dto.room_id, savedMessage);

    // 3. Kembalikan respons ke pengirim (HTTP Response)
    return savedMessage;
  }
}
