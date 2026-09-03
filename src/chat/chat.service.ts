import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan, In, Not, IsNull } from 'typeorm';

import { ChatRoom } from './entities/chat-room.entity';
import { ChatMessage, ChatMessageType } from './entities/chat-message.entity';
import { CreateMessageDto } from './dto/create-message.dto';
import { User } from '../user/entities/user.entity';

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(ChatRoom)
    private roomRepository: Repository<ChatRoom>,

    @InjectRepository(ChatMessage)
    private messageRepository: Repository<ChatMessage>,

    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {}

  /**
   * Identitas dari JWT (tidak bisa dipalsukan client):
   * admin token → { sub, username, role: 'ADMIN' }
   * buyer token  → { sub, email, role: 'USER' }
   */
  private getActorId(userPayload: any): string | undefined {
    return userPayload?.sub || userPayload?.id;
  }

  private isAdminActor(userPayload: any): boolean {
    return (
      userPayload?.role === 'ADMIN' ||
      typeof userPayload?.username === 'string'
    );
  }

  private async getRoomOrThrow(roomId: string): Promise<ChatRoom> {
    const room = await this.roomRepository.findOne({
      where: { id: roomId },
    });
    if (!room) {
      throw new NotFoundException('Chat room not found');
    }
    return room;
  }

  /** Pembeli hanya bisa akses room miliknya; admin boleh akses semua room. */
  private async assertRoomAccess(
    room: ChatRoom,
    userPayload: any,
  ): Promise<void> {
    if (this.isAdminActor(userPayload)) return;
    const actorId = this.getActorId(userPayload);
    if (!actorId || room.buyer_id !== actorId) {
      throw new ForbiddenException('Akses ditolak!');
    }
  }

  // 1. Inisialisasi atau ambil room user
  async getOrCreateRoom(buyerId: string, userPayload: any) {
    const isAdmin = this.isAdminActor(userPayload);
    const actorId = this.getActorId(userPayload);

    // Buyer tidak boleh membuka/membuat room atas nama buyer lain.
    const targetBuyerId = isAdmin
      ? buyerId || actorId
      : actorId;

    if (!targetBuyerId) {
      throw new BadRequestException('buyer_id wajib diisi');
    }

    let room = await this.roomRepository.findOne({
      where: { buyer_id: targetBuyerId },
    });

    if (!room) {
      room = this.roomRepository.create({ buyer_id: targetBuyerId });
      await this.roomRepository.save(room);
    }
    return room;
  }

  // 2. Ambil list room untuk Dashboard Admin atau User
  async findAllRooms(userPayload: any) {
    if (this.isAdminActor(userPayload)) {
      // Admin: ambil semua room yang sudah memiliki pesan beserta nama pembeli
      const rooms = await this.roomRepository.find({
        where: { last_message_at: Not(IsNull()) },
        order: { last_message_at: 'DESC' },
      });

      // Ambil data user untuk setiap room
      const buyerIds = rooms.map((room) => room.buyer_id);
      const users =
        buyerIds.length > 0
          ? await this.userRepository.findBy({ id: In(buyerIds) })
          : [];
      const userMap = new Map(users.map((u) => [u.id, u.full_name]));

      return rooms.map((room) => ({
        ...room,
        buyer_name: userMap.get(room.buyer_id) || null,
      }));
    } else {
      // Jika user biasa, ambil hanya room miliknya
      const userId = this.getActorId(userPayload);
      if (!userId) {
        throw new ForbiddenException('Akses ditolak!');
      }
      const rooms = await this.roomRepository.find({
        where: { buyer_id: userId },
        order: { last_message_at: 'DESC' },
      });

      return rooms.map((room) => ({
        ...room,
        buyer_name: null,
      }));
    }
  }

  // 3. Simpan pesan (TEXT atau MEDIA)
  async saveMessage(
    dto: CreateMessageDto,
    mediaUrl: string | null | undefined,
    userPayload: any,
  ) {
    const room = await this.getRoomOrThrow(dto.room_id);
    await this.assertRoomAccess(room, userPayload);

    // 🔒 sender_id SELALU dari JWT — jangan percaya body request.
    const senderId = this.getActorId(userPayload);
    if (!senderId) {
      throw new ForbiddenException('Akses ditolak!');
    }

    // 🔥 Untuk IMAGE type: simpan caption di content + image URL menggunakan separator khusus
    let finalContent: string;
    const isImageMsg = dto.message_type === ChatMessageType.IMAGE;

    if (isImageMsg && mediaUrl) {
      // Format: image_url\n---\ncaption (caption optional)
      const caption = dto.content || '';
      finalContent = caption ? `${mediaUrl}\n---\n${caption}` : mediaUrl;
    } else {
      finalContent = mediaUrl || dto.content || '';
    }

    // Opsional: Validasi untuk mencegah pesan kosong masuk ke database
    // ⭐ Izinkan pesan dengan HANYA produk (tanpa text) selama product_id ada
    if (!finalContent && !dto.product_id) {
      throw new BadRequestException('Message content cannot be empty');
    }

    const messageType = dto.message_type || ChatMessageType.TEXT;

    const message = this.messageRepository.create({
      room,
      sender_id: senderId,
      message_type: messageType,
      content: finalContent, // Sekarang finalContent murni bertipe 'string'
      product_id: dto.product_id || null,
    });

    const savedMessage = await this.messageRepository.save(message);

    // Update data denormalisasi di tabel Room
    room.last_message_content =
      messageType === ChatMessageType.TEXT ? finalContent : `[${messageType}]`;
    room.last_message_at = new Date();

    // Logika unread count: Jika pengirim adalah pembeli, tambah unread admin
    if (senderId === room.buyer_id) {
      room.unread_count_admin += 1;
    } else {
      room.unread_count_buyer += 1;
    }

    await this.roomRepository.save(room);

    const fullyLoadedMessage = await this.messageRepository.findOne({
      where: { id: savedMessage.id },
      relations: ['room', 'product', 'product.images'],
    });

    return fullyLoadedMessage;
  }

  // 4. Ambil pesan dengan Cursor-Based Pagination (hanya room milik sendiri / admin)
  async getMessagesForUser(
    roomId: string,
    userPayload: any,
    cursorId?: string,
    limit: number = 20,
  ) {
    const room = await this.getRoomOrThrow(roomId);
    await this.assertRoomAccess(room, userPayload);

    const whereCondition: any = { room: { id: roomId } };

    if (cursorId) {
      whereCondition.id = LessThan(cursorId);
    }

    const messages = await this.messageRepository.find({
      where: whereCondition,
      order: { id: 'DESC' }, // Urutkan dari terbaru
      take: limit,
      relations: ['product', 'product.images'],
    });

    // Balik urutan untuk frontend agar yang terlama di atas
    return messages.reverse();
  }

  // 5. Reset unread count saat admin membuka chat
  async markRoomAsReadAdmin(roomId: string, userPayload: any) {
    if (!this.isAdminActor(userPayload)) {
      throw new ForbiddenException('Akses ditolak! Hanya admin.');
    }
    await this.roomRepository.update(roomId, { unread_count_admin: 0 });
    return { message: 'Room marked as read by admin' };
  }

  // 6. Reset unread count saat buyer membuka chat
  async markRoomAsReadBuyer(roomId: string, userPayload: any) {
    const room = await this.getRoomOrThrow(roomId);
    const actorId = this.getActorId(userPayload);
    if (!actorId || room.buyer_id !== actorId) {
      throw new ForbiddenException('Akses ditolak!');
    }
    await this.roomRepository.update(roomId, { unread_count_buyer: 0 });
    return { message: 'Room marked as read by buyer' };
  }
}
